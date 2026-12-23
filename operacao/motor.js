import { LIMITE_FILA, TENTATIVAS, CONFIANCA, ROTINA, TEMPOS, ACOES, ESTADOS, dataDe, horaDe, semanaDe, diaUtil, somarDias, proximoUtil, somarUteis } from './regras.js';
import { MODELOS } from './textos.js';
import { semear } from './banco.js';

// O motor: leva cada tarefa pelo caminho do documento e grava um evento a cada mudança. Tudo que ele sabe está no banco,
// então parar no meio e abrir de novo continua do mesmo ponto.
//
//   a fazer -> fazendo -> em revisão -> (sai da empresa?) -> aguardando você -> concluída
//                 ^____________|_______________________________________|   devolução
//
// Um funcionário só age quando é chamado: por um dia em andamento, por uma tarefa nova ou por uma resposta do diretor (`chamada`).

export class ErroDeUso extends Error {}
const recusar = (msg) => { throw new ErroDeUso(msg); };
const texto = (v, max, nome) => { const s = typeof v === 'string' ? v.trim() : ''; if (s.length > max) recusar(`${nome}: no máximo ${max} caracteres.`); return s; };

export function criarMotor({ banco: b, respostas, tempos = TEMPOS, relogio = () => new Date() }) {
  const agora = () => relogio().toISOString(), emCurso = new Map(), ocupados = new Set(), esperas = new Set();
  let geracao = 0, parado = false, agendado = false, rotinaEmCurso = null, repetir = null;

  // ---------- leitura ----------
  const cadeiras = () => b.todos('SELECT * FROM cadeiras WHERE ativa = 1 ORDER BY rowid'), cadeira = (id) => b.um('SELECT * FROM cadeiras WHERE id = ?', id);
  const diaAberto = () => b.um("SELECT * FROM dias WHERE fase <> 'encerrado' ORDER BY dia DESC");
  const hoje = () => diaAberto()?.dia ?? b.um('SELECT dia FROM dias ORDER BY dia DESC')?.dia ?? proximoUtil(dataDe(relogio()));
  const proximoDia = () => { const u = b.um('SELECT dia FROM dias ORDER BY dia DESC'), h = proximoUtil(dataDe(relogio())); return u ? (u.dia >= h ? proximoUtil(somarDias(u.dia, 1)) : h) : h; };
  const contar = (estado) => b.um('SELECT count(*) n FROM tarefas WHERE estado = ?', estado).n;
  const abertas = () => b.todos("SELECT * FROM tarefas WHERE estado NOT IN ('concluida', 'recusada') ORDER BY ordem, id");
  const entrega = (id) => b.um('SELECT * FROM entregas WHERE tarefa = ? ORDER BY versao DESC', id);
  const ajustes = (id) => b.todos("SELECT quem, comentario FROM aprovacoes WHERE tarefa = ? AND resposta = 'ajuste' ORDER BY id", id);
  const filaCheia = () => contar('aguardando') + contar('espera_vaga') >= LIMITE_FILA;

  // ---------- escrita ----------
  const evento = (tipo, texto, { tarefa = null, quem = null, para = null, custo = 0 } = {}) => b.inserir('eventos', { em: agora(), dia: hoje(), tipo, tarefa, quem, para, texto, custo });
  /** ao retomar depois de fechar no meio de um passo, o aviso de início não se repete */
  const eventoDeInicio = (tipo, texto, o) => { if (b.um('SELECT tipo FROM eventos WHERE tarefa = ? ORDER BY id DESC', o.tarefa)?.tipo !== tipo) evento(tipo, texto, o); };
  const passar = (t, estado, campos = {}) => b.mudar(t.id, { estado, mudou_em: agora(), ...campos });
  const naFrente = () => (b.um('SELECT min(ordem) m FROM tarefas').m ?? 0) - 1;

  function criar({ titulo, detalhe = '', pronto = '', modelo = null, responsavel, acao, prazo, origem = 'inicio', chamada = 0 }) {
    const c = cadeira(responsavel), em = agora(), ordem = (b.um('SELECT max(ordem) m FROM tarefas').m ?? 0) + 1;
    const id = b.inserir('tarefas', { titulo, detalhe, pronto, modelo, responsavel, revisor: c.revisor, acao, origem, prazo: prazo || somarUteis(hoje(), 3), descrita: pronto ? 1 : 0, chamada, ordem, criada_em: em, mudou_em: em });
    evento('tarefa_criada', { diretor: `Você pediu “${titulo}” a ${c.nome}`, rotina: `${c.nome} abriu “${titulo}”`, inicio: `“${titulo}” entrou na lista de ${c.nome}` }[origem], { tarefa: id, quem: origem === 'diretor' ? 'diretor' : responsavel, para: responsavel });
    return id;
  }
  function travar(t, motivo) {
    passar(t, 'travada', { motivo, chamada: 0 }); evento('travada', `“${t.titulo}” travou: ${motivo}`, { tarefa: t.id, quem: t.responsavel });
    evento('levada_ao_diretor', `Rui trouxe a você a tarefa travada “${t.titulo}”`, { tarefa: t.id, quem: 'rui', para: 'diretor' });
  }
  function porNaFila(t) { passar(t, 'aguardando', { fila_em: agora() }); evento('fila_entrou', `${cadeira(t.responsavel).nome} espera a sua resposta sobre “${t.titulo}”`, { tarefa: t.id, quem: t.responsavel, para: 'diretor' }); }
  const concluir = (t, frase) => { passar(t, 'concluida', { concluida_em: agora(), concluida_dia: hoje(), chamada: 0, motivo: '' }); evento('concluida', frase, { tarefa: t.id, quem: t.responsavel }); };
  /** devolvida: volta para quem fez. Se a pessoa já está em outra tarefa, espera a vez na frente da lista (uma por vez). */
  function devolver(t, campos) { const livre = !b.um("SELECT 1 FROM tarefas WHERE responsavel = ? AND id <> ? AND estado IN ('fazendo', 'revisao')", t.responsavel, t.id); passar(t, livre ? 'fazendo' : 'a_fazer', { passo: 'producao', chamada: 1, ordem: naFrente(), ...campos }); }

  // ---------- execução de um passo ----------
  const esperar = (ms) => new Promise((ok) => { const x = { ok }; x.t = setTimeout(() => { esperas.delete(x); ok(); }, ms); esperas.add(x); });
  /** ocupa as pessoas, pede o trabalho à camada de respostas e grava o resultado, se a tarefa ainda estiver no mesmo ponto */
  async function executar(etapa, t, pessoas, ms, pedir, gravar) {
    const g = geracao; emCurso.set(t.id, { etapa, pessoas }); pessoas.forEach((p) => ocupados.add(p));
    try {
      const [r] = await Promise.all([pedir(), esperar(ms)]); if (g !== geracao || parado) return;
      const a = b.tarefa(t.id); if (a.estado === t.estado && a.passo === t.passo) b.transacao(() => { gravar(r, a); if (a.falhas) b.mudar(t.id, { falhas: 0 }); });
    } catch (e) { if (g === geracao && !parado) falhou(t, e); }
    finally { if (g === geracao && !parado) { emCurso.delete(t.id); pessoas.forEach((p) => ocupados.delete(p)); girar(); } }
  }
  function falhou(t, e) {
    console.warn(`off.ice, tarefa ${t.id}:`, e.message);
    b.transacao(() => { const a = b.tarefa(t.id), n = a.falhas + 1; b.mudar(t.id, { falhas: n }); if (n >= TENTATIVAS) travar(a, `Duas tentativas sem sucesso. ${e.message}`); else evento('falha', `A tentativa em “${a.titulo}” não deu certo; será feita de novo`, { tarefa: a.id, quem: a.responsavel }); });
  }

  const passos = {
    descrever(t) {
      const bia = cadeira('bia'); return executar('descrever', t, ['bia'], tempos.descrever, () => respostas.pedir('descrever', bia, { tarefa: t }), (r) => { b.mudar(t.id, { pronto: r.pronto, descrita: 1 }); evento('tarefa_descrita', `Bia descreveu “${t.titulo}”: ${r.pronto}`, { tarefa: t.id, quem: 'bia', custo: r.custo ?? 0 }); });
    },
    assistente(t) {
      const c = cadeira(t.responsavel); eventoDeInicio('assistente_chamado', `${c.nome} chamou ${c.assistente_nome} para ajudar em “${t.titulo}”`, { tarefa: t.id, quem: c.id, para: c.assistente });
      return executar('assistente', t, [c.id], tempos.assistente, () => respostas.pedir('assistir', c, { tarefa: t }), (r) => { b.mudar(t.id, { passo: 'producao', apoio: r.texto }); evento('assistente_entregou', `${c.assistente_nome} entregou o material a ${c.nome}`, { tarefa: t.id, quem: c.assistente, para: c.id, custo: r.custo ?? 0 }); });
    },
    producao(t) {
      const c = cadeira(t.responsavel), versao = (entrega(t.id)?.versao ?? 0) + 1;
      return executar('producao', t, [c.id], tempos.producao, () => respostas.pedir('produzir', c, { tarefa: { ...t, prazoTexto: t.prazo.split('-').reverse().join('/') }, versao, ajustes: ajustes(t.id) }), (r) => {
        if (r.pergunta) return travar(t, r.pergunta);
        b.inserir('entregas', { tarefa: t.id, versao, resumo: r.resumo, corpo: r.corpo, peca: r.peca ?? null, mudou: r.mudou ?? '', apoio: t.apoio, em: agora() });
        evento('entrega_pronta', `${c.nome} terminou a versão ${versao} de “${t.titulo}”`, { tarefa: t.id, quem: c.id, custo: r.custo ?? 0 });
        passar(t, 'revisao'); evento('mudou_de_maos', `“${t.titulo}” passou de ${c.nome} para ${cadeira(t.revisor).nome}`, { tarefa: t.id, quem: c.id, para: t.revisor });
      });
    },
    revisao(t) {
      const c = cadeira(t.responsavel), r = cadeira(t.revisor), e = entrega(t.id); eventoDeInicio('revisao_iniciada', `${r.nome} revisa “${t.titulo}” com ${c.nome}`, { tarefa: t.id, quem: r.id, para: c.id });
      return executar('revisao', t, [r.id, c.id], tempos.revisao, () => respostas.pedir('revisar', r, { tarefa: t, entrega: e, ajustes: ajustes(t.id) }), (x) => {
        b.inserir('aprovacoes', { tarefa: t.id, entrega: e.id, quem: r.id, resposta: x.aprovado ? 'aprovar' : 'ajuste', comentario: x.comentario, em: agora() });
        if (!x.aprovado) {
          evento('revisao_ajuste', `${r.nome} pediu ajuste em “${t.titulo}”: ${x.comentario}`, { tarefa: t.id, quem: r.id, para: c.id, custo: x.custo ?? 0 });
          const n = t.voltas_colega + 1; b.mudar(t.id, { voltas_colega: n }); if (n >= TENTATIVAS) return travar(t, `${r.nome} devolveu duas vezes. ${x.comentario}`);
          passar(t, 'fazendo', { passo: 'producao' }); return void evento('mudou_de_maos', `“${t.titulo}” voltou de ${r.nome} para ${c.nome}`, { tarefa: t.id, quem: r.id, para: c.id });
        }
        evento('revisao_aprovada', `${r.nome} aprovou “${t.titulo}” na revisão`, { tarefa: t.id, quem: r.id, para: c.id, custo: x.custo ?? 0 }); b.mudar(t.id, { voltas_colega: 0 });
        if (!ACOES[t.acao].sai) return concluir(t, `“${t.titulo}” foi concluída`);
        if (contar('aguardando') < LIMITE_FILA) return porNaFila(t);
        passar(t, 'espera_vaga', { fila_em: agora() }); evento('fila_cheia', `A sua fila está cheia: “${t.titulo}” espera uma vaga`, { tarefa: t.id, quem: t.responsavel, para: 'diretor' });
      });
    },
  };

  // ---------- decisão do próximo passo ----------
  /** roda logo depois de qualquer mudança; começa tudo que pode começar agora */
  function girar() { if (agendado || parado) return; agendado = true; queueMicrotask(() => { agendado = false; if (parado) return; try { rodada(); } catch (e) { console.error('off.ice, operação:', e); clearTimeout(repetir); repetir = setTimeout(girar, 5000); } }); }
  function rodada() {
    const livre = (...ids) => ids.every((id) => !ocupados.has(id)), dia = diaAberto(), trabalhando = dia?.fase === 'trabalho';
    // quem esperava vaga entra na fila, na ordem de chegada
    while (contar('aguardando') < LIMITE_FILA) { const t = b.um("SELECT * FROM tarefas WHERE estado = 'espera_vaga' ORDER BY fila_em, id"); if (!t) break; b.transacao(() => porNaFila(t)); }
    for (const t of b.todos("SELECT * FROM tarefas WHERE estado = 'revisao' ORDER BY mudou_em, id")) if (!emCurso.has(t.id) && livre(t.revisor, t.responsavel)) passos.revisao(t);
    for (const t of b.todos("SELECT * FROM tarefas WHERE estado = 'fazendo' ORDER BY ordem, id")) if (!emCurso.has(t.id) && livre(t.responsavel)) passos[t.passo](t);
    const chamadas = b.todos("SELECT * FROM tarefas WHERE estado = 'a_fazer' ORDER BY ordem, id").filter((t) => trabalhando || t.chamada);
    for (const t of chamadas) if (!t.descrita && !emCurso.has(t.id) && livre('bia')) passos.descrever(t);
    // cada um pega a próxima da própria lista, uma por vez
    const cheia = filaCheia();
    for (const c of cadeiras()) {
      if (!livre(c.id) || b.um("SELECT 1 FROM tarefas WHERE responsavel = ? AND estado IN ('fazendo', 'revisao')", c.id)) continue;
      const minhas = chamadas.filter((t) => t.responsavel === c.id && t.descrita && !emCurso.has(t.id)), retomada = (t) => t.voltas_diretor > 0 || t.orientacao;
      const t = minhas.find((x) => !cheia || !ACOES[x.acao].sai || retomada(x));
      if (t) { b.transacao(() => { passar(t, 'fazendo'); evento('tarefa_iniciada', `${c.nome} ${t.passo === 'producao' ? 'retomou' : 'começou'} “${t.titulo}”`, { tarefa: t.id, quem: c.id }); }); passos[t.passo](b.tarefa(t.id)); continue; }
      if (!trabalhando) continue;
      const avisou = (tipo) => b.um('SELECT 1 FROM eventos WHERE dia = ? AND tipo = ? AND quem = ?', dia.dia, tipo, c.id);
      if (minhas.length) { if (!avisou('fila_segura')) evento('fila_segura', `A sua fila está cheia. ${c.nome} não começa outra entrega externa até abrir vaga`, { quem: c.id, para: 'diretor' }); }
      else if (!chamadas.some((x) => x.responsavel === c.id) && !avisou('sem_tarefa')) evento('sem_tarefa', c.id === 'bia' ? 'Bia terminou a própria lista' : `${c.nome} avisou a Bia que está sem tarefa`, { quem: c.id, para: 'bia' });
    }
    if (dia && !rotinaEmCurso) {
      if (dia.fase === 'plano' && livre('rui')) return void rotina(dia, 'plano');
      if (dia.fase === 'resumo' && livre('rui')) return void rotina(dia, 'resumo');
      if (trabalhando && dia.modo === 'manual' && !emCurso.size && !agendado) { b.rodar("UPDATE dias SET fase = 'resumo' WHERE dia = ?", dia.dia); girar(); }
    }
  }

  // ---------- a rotina do dia ----------
  const depoisDoPlano = (dia) => (dia.modo === 'real' && horaDe(relogio()) < ROTINA.trabalho ? 'espera' : 'trabalho'); // no horário real, as tarefas começam às 9h
  async function rotina(dia, etapa) {
    const g = geracao, rui = cadeira('rui'); rotinaEmCurso = etapa; ocupados.add('rui');
    try {
      const l = abertas(), travadas = l.filter((t) => t.estado === 'travada'); let pedido;
      if (etapa === 'plano') pedido = respostas.pedir('planejar', rui, { dia: dia.dia, tarefas: l, cadeiras: cadeiras(), travadas, atrasadas: l.filter((t) => t.prazo < dia.dia) });
      else {
        const inicioDaSemana = somarDias(dia.dia, -((semanaDe(dia.dia) + 6) % 7)), sexta = semanaDe(dia.dia) === 5;
        pedido = respostas.pedir('resumir', rui, { dia: dia.dia, feitas: b.todos("SELECT * FROM tarefas WHERE estado = 'concluida' AND concluida_dia = ?", dia.dia), abertas: l, gasto: b.um('SELECT coalesce(sum(custo), 0) s FROM eventos WHERE dia = ?', dia.dia).s, confianca: confianca(),
          semana: sexta ? { concluidas: b.todos("SELECT * FROM tarefas WHERE estado = 'concluida' AND concluida_dia BETWEEN ? AND ?", inicioDaSemana, dia.dia), devolucoes: b.um("SELECT count(*) n FROM eventos WHERE tipo IN ('revisao_ajuste', 'ajuste_pedido') AND dia BETWEEN ? AND ?", inicioDaSemana, dia.dia).n } : null });
      }
      const [r] = await Promise.all([pedido, esperar(tempos[etapa])]); if (g !== geracao || parado) return;
      b.transacao(() => {
        if (etapa === 'plano') {
          b.rodar("UPDATE dias SET plano = ?, fase = ? WHERE dia = ?", r.texto, depoisDoPlano(dia), dia.dia); evento('dia_plano', 'Rui montou o plano do dia', { quem: 'rui', custo: r.custo ?? 0 });
          if (semanaDe(dia.dia) === 1) { const m = MODELOS.semana, id = criar({ ...m, modelo: 'semana', origem: 'rotina', prazo: dia.dia }); b.mudar(id, { ordem: naFrente() }); }
        } else { b.rodar("UPDATE dias SET resumo = ?, fase = 'encerrado', encerrado_em = ? WHERE dia = ?", r.texto, agora(), dia.dia); evento('dia_resumo', semanaDe(dia.dia) === 5 ? 'Rui enviou o resumo do dia e fechou a semana' : 'Rui enviou o resumo do dia', { quem: 'rui', custo: r.custo ?? 0 }); }
      });
    } catch (e) { // o dia não pode ficar preso: segue sem o texto e deixa isso registrado
      if (g === geracao && !parado) b.transacao(() => { b.rodar(`UPDATE dias SET ${etapa} = ?, fase = ?, encerrado_em = ? WHERE dia = ?`, 'O Rui não conseguiu escrever este texto.', etapa === 'plano' ? depoisDoPlano(dia) : 'encerrado', etapa === 'plano' ? null : agora(), dia.dia); evento('falha', `Rui não conseguiu escrever o ${etapa} do dia: ${e.message}`, { quem: 'rui' }); });
    } finally { if (g === geracao && !parado) { rotinaEmCurso = null; ocupados.delete('rui'); girar(); } }
  }
  /** tipos de ação com muitas aprovações seguidas do diretor, sem ajuste */
  const confianca = () => Object.keys(ACOES).filter((a) => { const l = b.todos("SELECT p.resposta FROM aprovacoes p JOIN tarefas t ON t.id = p.tarefa WHERE p.quem = 'diretor' AND t.acao = ? ORDER BY p.id DESC LIMIT ?", a, CONFIANCA); return l.length === CONFIANCA && l.every((x) => x.resposta === 'aprovar'); });
  function abrirDia(modo, dia) { b.transacao(() => { b.inserir('dias', { dia, fase: 'plano', modo, iniciado_em: agora() }); evento('dia_inicio', 'O dia começou', { quem: 'rui' }); }); girar(); }
  /** horário real: só vale enquanto o servidor estiver aberto */
  function verRelogio() {
    if (parado || b.meta('horario_real') !== '1') return; const n = relogio(), d = dataDe(n), h = horaDe(n), dia = diaAberto();
    if (dia?.modo === 'real' && dia.fase === 'espera' && (dia.dia < d || h >= ROTINA.trabalho)) { b.rodar("UPDATE dias SET fase = 'trabalho' WHERE dia = ?", dia.dia); girar(); }
    else if (dia?.modo === 'real' && dia.fase === 'trabalho' && (dia.dia < d || h >= ROTINA.resumo)) { b.rodar("UPDATE dias SET fase = 'resumo' WHERE dia = ?", dia.dia); girar(); }
    else if (!dia && diaUtil(d) && h >= ROTINA.plano && h < ROTINA.resumo && !b.um('SELECT 1 FROM dias WHERE dia >= ?', d)) abrirDia('real', d);
  }

  // ---------- o que o diretor pode fazer ----------
  const existente = (id) => b.tarefa(Number(id) || 0) ?? recusar('Esta tarefa não existe mais.');
  const api = {
    criarTarefa(p) {
      const m = p.modelo ? MODELOS[p.modelo] : null; if (p.modelo && (!m || m.rotina)) recusar('Modelo desconhecido.');
      const titulo = texto(p.titulo ?? m?.titulo, 120, 'Título') || recusar('Dê um título à tarefa.'), responsavel = m?.responsavel ?? p.responsavel, acao = m?.acao ?? p.acao; // quem usa um modelo fica com o texto pronto dele
      if (!cadeira(responsavel)?.ativa) recusar('Escolha quem vai fazer.'); if (!Object.hasOwn(ACOES, acao)) recusar('Escolha o tipo de tarefa.');
      if (p.prazo && (!/^\d{4}-\d{2}-\d{2}$/.test(p.prazo) || Number.isNaN(Date.parse(p.prazo)))) recusar('Confira o prazo.');
      const id = b.transacao(() => criar({ titulo, detalhe: texto(p.detalhe ?? m?.detalhe, 2000, 'Descrição'), pronto: texto(p.pronto ?? m?.pronto, 400, 'Pronto quando'), modelo: p.modelo || null, responsavel, acao, prazo: p.prazo || null, origem: 'diretor', chamada: 1 }));
      girar(); return { id };
    },
    decidir(id, { resposta, comentario, versao }) {
      const t = existente(id), c = texto(comentario, 2000, 'Comentário'), e = entrega(t.id), nome = cadeira(t.responsavel).nome;
      if (t.estado !== 'aguardando') recusar('Esta tarefa não está mais esperando a sua resposta.'); if (e.versao !== Number(versao)) recusar('Há uma versão mais nova. Leia antes de responder.');
      if (!['aprovar', 'ajuste', 'recusar'].includes(resposta)) recusar('Resposta desconhecida.'); if (resposta === 'ajuste' && !c) recusar('Escreva o que precisa mudar.');
      b.transacao(() => {
        b.inserir('aprovacoes', { tarefa: t.id, entrega: e.id, quem: 'diretor', resposta, comentario: c, em: agora() }); const o = { tarefa: t.id, quem: 'diretor', para: t.responsavel }, fim = c ? `: ${c}` : '';
        if (resposta === 'aprovar') { evento('aprovada', `Você aprovou “${t.titulo}”${fim}`, o); concluir(t, `“${t.titulo}” foi concluída com a sua aprovação`); }
        else if (resposta === 'recusar') { evento('recusada', `Você recusou “${t.titulo}”${fim}`, o); passar(t, 'recusada', { motivo: c, concluida_em: agora(), concluida_dia: hoje(), chamada: 0 }); }
        else { evento('ajuste_pedido', `Você pediu ajuste em “${t.titulo}”: ${c}`, o); const n = t.voltas_diretor + 1; if (n >= TENTATIVAS) { b.mudar(t.id, { voltas_diretor: n }); travar(t, `Você devolveu duas vezes. ${nome} parou para não insistir no mesmo erro.`); } else devolver(t, { voltas_diretor: n }); }
      });
      girar(); return { ok: true };
    },
    destravar(id, { orientacao }) {
      const t = existente(id), o = texto(orientacao, 2000, 'Orientação') || recusar('Escreva a informação ou a orientação que falta.'); if (t.estado !== 'travada') recusar('Esta tarefa não está mais travada.');
      b.transacao(() => { evento('destravada', `Você destravou “${t.titulo}”: ${o}`, { tarefa: t.id, quem: 'diretor', para: t.responsavel }); devolver(t, { voltas_colega: 0, voltas_diretor: 0, falhas: 0, motivo: '', orientacao: o }); });
      girar(); return { ok: true };
    },
    encerrar(id) { const t = existente(id); if (t.estado !== 'travada') recusar('Só dá para encerrar uma tarefa travada.'); b.transacao(() => { evento('recusada', `Você encerrou “${t.titulo}” sem concluir`, { tarefa: t.id, quem: 'diretor', para: t.responsavel }); passar(t, 'recusada', { concluida_em: agora(), concluida_dia: hoje() }); }); return { ok: true }; },
    rodarDia() { if (diaAberto()) recusar('O dia já está em andamento.'); const dia = proximoDia(); abrirDia('manual', dia); return { dia }; },
    horarioReal(ligado) { b.meta('horario_real', ligado ? '1' : '0'); if (!ligado) b.rodar("UPDATE dias SET modo = 'manual', fase = CASE fase WHEN 'espera' THEN 'trabalho' ELSE fase END WHERE modo = 'real' AND fase <> 'encerrado'"); verRelogio(); girar(); return { ligado: !!ligado }; },
    recomecar(confirma) {
      if (confirma !== 'RECOMEÇAR') recusar('Falta confirmar.');
      geracao++; for (const x of esperas) { clearTimeout(x.t); x.ok(); } esperas.clear(); emCurso.clear(); ocupados.clear(); rotinaEmCurso = null;
      b.transacao(() => { b.apagar(); preparar(); }); girar(); return { ok: true };
    },

    // ---------- leitura para a tela e para a cena ----------
    estado(desde) {
      const ultimo = b.um('SELECT max(id) m FROM eventos').m ?? 0, dia = diaAberto();
      return {
        ensaio: b.meta('ensaio'), ultimo, eventos: Number.isInteger(desde) && desde >= 0 && desde < ultimo ? b.todos('SELECT * FROM eventos WHERE id > ? ORDER BY id LIMIT 200', desde) : [],
        dia: dia ? { dia: dia.dia, fase: dia.fase, modo: dia.modo } : null, hoje: hoje(), proximo: proximoDia(), horarioReal: b.meta('horario_real') === '1', limite: LIMITE_FILA,
        cadeiras: cadeiras(), emCurso: [...emCurso].map(([tarefa, x]) => ({ tarefa, ...x })), rotina: rotinaEmCurso,
        tarefas: b.todos('SELECT t.id, t.titulo, t.detalhe, t.pronto, t.responsavel, t.revisor, t.acao, t.prazo, t.estado, t.passo, t.motivo, t.fila_em, t.mudou_em, t.concluida_dia, t.ordem, e.versao, e.resumo FROM tarefas t LEFT JOIN entregas e ON e.id = (SELECT id FROM entregas WHERE tarefa = t.id ORDER BY versao DESC LIMIT 1) ORDER BY t.ordem, t.id'),
      };
    },
    tarefa(id) { const t = existente(id); return { tarefa: t, entregas: b.todos('SELECT * FROM entregas WHERE tarefa = ? ORDER BY versao DESC', t.id), aprovacoes: b.todos('SELECT p.*, e.versao FROM aprovacoes p JOIN entregas e ON e.id = p.entrega WHERE p.tarefa = ? ORDER BY p.id', t.id), eventos: b.todos('SELECT * FROM eventos WHERE tarefa = ? ORDER BY id', t.id) }; },
    historico(antes) { return { eventos: b.todos('SELECT * FROM eventos WHERE id < ? ORDER BY id DESC LIMIT 100', antes > 0 ? antes : Number.MAX_SAFE_INTEGER) }; },
    dias() { return { dias: b.todos('SELECT * FROM dias ORDER BY dia DESC LIMIT 30') }; },
    catalogo() { return { acoes: ACOES, estados: ESTADOS, rotina: ROTINA, modelos: Object.entries(MODELOS).filter(([, m]) => !m.rotina).map(([id, m]) => ({ id, titulo: m.titulo, detalhe: m.detalhe, pronto: m.pronto, responsavel: m.responsavel, acao: m.acao })) }; },
    parar() { parado = true; clearInterval(tique); clearTimeout(repetir); for (const x of esperas) { clearTimeout(x.t); x.ok(); } esperas.clear(); b.fechar(); },
  };
  function preparar() { if (semear(b, { criar })) b.meta('ensaio', `${agora()}-${geracao}`); }
  preparar(); const tique = setInterval(verRelogio, 20000); tique.unref?.(); verRelogio(); girar();
  return api;
}
