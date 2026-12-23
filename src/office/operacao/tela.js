import './operacao.css';

// A tela do diretor: fila de aprovação, tarefas, histórico e rotina. Tudo que aparece aqui vem do banco local.
const API = '/__operacao/';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const dataBr = (d) => (d ? d.split('-').reverse().slice(0, 2).join('/') : ''), DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const diaBr = (d) => `${DIAS[new Date(`${d}T12:00:00`).getDay()]}, ${dataBr(d)}`, hora = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const VERSAO = (n) => (n > 1 ? `versão ${n}` : 'primeira versão');

/** marcação simples das entregas: ## título, - item, **destaque**. O texto é sempre escapado antes. */
function prosa(t) {
  let html = '', lista = false; const linha = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'), fechar = () => { if (lista) html += '</ul>'; lista = false; };
  for (const l of String(t ?? '').split('\n')) { if (l.startsWith('- ')) { if (!lista) html += '<ul>'; lista = true; html += `<li>${linha(l.slice(2))}</li>`; continue; } fechar(); if (l.startsWith('## ')) html += `<h4>${linha(l.slice(3))}</h4>`; else if (l.trim()) html += `<p>${linha(l)}</p>`; }
  fechar(); return html;
}
/** a peça entra como imagem: um SVG assim não executa nada */
const peca = (svg, alt) => (svg ? `<img class="op-peca" alt="${esc(alt)}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}">` : '');

export function criarTela({ raiz, aoReceber, aoEscolher }) {
  let estado = null, catalogo = null, aba = 'fila', aberta = null, detalhe = null, versao = null, extra = null, ultimo = null, ensaio = null, pintada = '', erro = '', ocupado = false, form = null, limite = 60;
  const rascunho = {}; // o que você digitou sobrevive às atualizações da tela
  raiz.innerHTML = `<header class="op-topo"><div><h2>Operação</h2><p class="op-dia"></p></div><button class="op-forte" data-a="dia"></button></header>
    <nav class="op-abas" aria-label="Partes da operação"></nav><p class="op-erro" role="alert" hidden></p><div class="op-corpo"></div>`;
  const $ = (s) => raiz.querySelector(s), corpo = $('.op-corpo');
  const nome = (id) => (id === 'diretor' ? 'Você' : estado.cadeiras.find((c) => c.id === id)?.nome ?? estado.cadeiras.find((c) => c.assistente === id)?.assistente_nome ?? id);
  const de = (...e) => estado.tarefas.filter((t) => e.includes(t.estado));

  async function pedir(caminho, dados) {
    const r = await fetch(API + caminho, dados ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dados) } : { cache: 'no-store' }), v = await r.json().catch(() => ({ erro: 'O servidor respondeu algo inesperado.' }));
    if (!r.ok) throw Object.assign(new Error(v.erro ?? 'Algo deu errado.'), { conhecido: true }); return v;
  }
  const avisar = (m) => { erro = m ?? ''; const p = $('.op-erro'); p.textContent = erro; p.hidden = !erro; };
  /** ação do diretor: um clique de cada vez, com o erro na tela se algo falhar */
  async function agir(caminho, dados, depois) { if (ocupado) return; ocupado = true; raiz.classList.add('ocupada'); try { const r = await pedir(caminho, dados); avisar(''); await depois?.(r); await atualizar(true); } catch (e) { avisar(e.conhecido ? e.message : 'Não consegui falar com o servidor. Ele está aberto no terminal?'); } finally { ocupado = false; raiz.classList.remove('ocupada'); } }

  // ---------- leitura periódica ----------
  let lendo = null, falhas = 0;
  function atualizar(forcar) { return (lendo = (lendo && !forcar ? lendo : (lendo ?? Promise.resolve()).catch(() => {}).then(ler)).finally(() => { lendo = null; })); }
  async function ler() {
    try {
      const e = await pedir(`estado${ultimo === null ? '' : `?desde=${ultimo}`}`); if (ensaio !== null && e.ensaio !== ensaio) { ultimo = null; aberta = detalhe = extra = null; e.eventos = []; }
      const mudou = e.ultimo !== ultimo; ensaio = e.ensaio; ultimo = e.ultimo; estado = e; if (falhas) avisar(''); falhas = 0; aoReceber(e);
      if (mudou || !extra) await carregarExtra(); pintar();
    } catch (x) { if (++falhas === 2 || !estado) avisar(x.conhecido ? x.message : 'Sem contato com o servidor. Os dados estão guardados; abra o servidor de novo para continuar.'); }
  }
  async function carregarExtra() {
    if (aberta) { const id = aberta; try { const d = await pedir(`tarefas/${id}`); if (aberta === id) detalhe = d; } catch (e) { if (!e.conhecido) throw e; aberta = detalhe = null; } }
    else if (aba === 'historico') extra = await pedir('historico'); else if (aba === 'rotina') extra = await pedir('dias'); else extra = {};
  }
  const ir = async (f) => { f(); extra = null; detalhe = null; avisar(''); try { await carregarExtra(); } catch { avisar('Sem contato com o servidor.'); } pintada = ''; pintar(); corpo.scrollTop = 0; };
  const abrir = (id) => { form = null; versao = null; const t = estado?.tarefas.find((x) => x.id === id); if (t) aoEscolher(t.responsavel); return ir(() => { aberta = id; }); };

  // ---------- desenho ----------
  const campo = (chave, html) => html.replace('<textarea', `<textarea data-r="${chave}"`);
  const SELO = { a_fazer: '', fazendo: 'anda', revisao: 'anda', espera_vaga: 'espera', aguardando: 'espera', concluida: 'boa', travada: 'ruim', recusada: '' };
  const selo = (e) => `<span class="op-selo ${SELO[e]}">${catalogo.estados[e]}</span>`;
  const item = (t) => `<button class="op-item" data-tarefa="${t.id}"><b>${esc(t.titulo)}</b><small>${nome(t.responsavel)} · até ${dataBr(t.prazo)}${t.versao ? ` · ${VERSAO(t.versao)}` : ''}</small>${selo(t.estado)}</button>`;

  function verFila() {
    const fila = de('aguardando').sort((a, b) => a.fila_em.localeCompare(b.fila_em)), porta = de('espera_vaga'), presas = de('travada');
    let h = `<div class="op-vagas" role="img" aria-label="${fila.length} de ${estado.limite} lugares da fila ocupados">${Array.from({ length: estado.limite }, (_, i) => `<i class="${i < fila.length ? 'cheia' : ''}"></i>`).join('')}<span>${fila.length} de ${estado.limite}</span></div>`;
    if (fila.length >= estado.limite) h += '<p class="op-nota">Fila cheia. Até você responder, a equipe segue só no trabalho interno.</p>';
    h += fila.map((t) => `<article class="op-pedido"><p class="op-sobre">${nome(t.responsavel)} · ${catalogo.acoes[t.acao].nome}</p><h3>${esc(t.titulo)}</h3><p>${esc(t.resumo)}</p><p class="op-porque">Por quê: ${esc(t.detalhe || t.pronto)}</p><button class="op-forte" data-tarefa="${t.id}">Ler e responder</button></article>`).join('');
    if (!fila.length) h += `<div class="op-vazio"><p>Nada espera a sua resposta.</p><p>${estado.dia ? 'A equipe está trabalhando. As entregas aparecem aqui depois da revisão.' : 'Rode o dia para a equipe pegar as próximas tarefas.'}</p></div>`;
    if (porta.length) h += `<h3 class="op-grupo">Esperando vaga na fila</h3>${porta.map(item).join('')}`;
    if (presas.length) h += `<h3 class="op-grupo">Travadas, precisam de você</h3>${presas.map((t) => `<button class="op-item presa" data-tarefa="${t.id}"><b>${esc(t.titulo)}</b><small>${esc(t.motivo)}</small></button>`).join('')}`;
    return h;
  }
  function verTarefas() {
    const G = [['Em andamento', de('fazendo', 'revisao')], ['Esperando você', de('aguardando', 'espera_vaga', 'travada')], ['A fazer', de('a_fazer')], ['Encerradas', de('concluida', 'recusada').sort((a, b) => b.mudou_em.localeCompare(a.mudou_em))]];
    return `<button class="op-leve larga" data-a="nova">Criar tarefa</button>${G.filter(([, l]) => l.length).map(([n, l]) => `<h3 class="op-grupo">${n} <span>${l.length}</span></h3>${l.map(item).join('')}`).join('')}`;
  }
  const evento = (e, comDia) => `<li data-tipo="${e.tipo}"${e.tarefa && !aberta ? ` ><button data-tarefa="${e.tarefa}">` : '><div>'}<time>${comDia ? `${dataBr(e.dia)} ` : ''}${hora(e.em)}</time><span>${esc(e.texto)}</span>${e.tarefa && !aberta ? '</button>' : '</div>'}</li>`;
  function verHistorico() {
    const l = extra?.eventos ?? []; let dia = '', h = ''; for (const e of l.slice(0, limite)) { if (e.dia !== dia) { if (dia) h += '</ol>'; dia = e.dia; h += `<h3 class="op-grupo">${diaBr(dia)}</h3><ol class="op-linha">`; } h += evento(e); }
    return `${h}${dia ? '</ol>' : ''}${l.length > limite || (l.length >= 100 && l.at(-1).id > 1) ? '<button class="op-leve larga" data-a="mais">Ver mais antigos</button>' : ''}`;
  }
  function verRotina() {
    const R = catalogo.rotina, l = extra?.dias ?? [], h = (x) => x.replace(/^0/, '').replace(':', 'h').replace('h00', 'h');
    return `<ol class="op-horarios"><li><b>${h(R.plano)}</b> Rui monta o plano do dia</li><li><b>${h(R.trabalho)}</b> Cada um pega a próxima tarefa</li><li><b>${h(R.resumo)}</b> Rui envia o resumo</li></ol>
      <label class="op-chave"><input type="checkbox" data-a="horario" ${estado.horarioReal ? 'checked' : ''}><span>Seguir o horário real, em dias úteis</span></label><p class="op-nota">Vale só enquanto o servidor estiver aberto neste computador.</p>
      ${l.map((d, i) => `<details class="op-dia-lido" ${i ? '' : 'open'}><summary>${diaBr(d.dia)}</summary>${d.resumo ? `<h3>Resumo do dia</h3>${prosa(d.resumo)}` : ''}${d.plano ? `<h3>Plano do dia</h3>${prosa(d.plano)}` : '<p>Rui está montando o plano.</p>'}</details>`).join('')}
      <div class="op-perigo"><h3>Recomeçar o ensaio</h3><p>Apaga tarefas, entregas, aprovações e histórico, e volta às quatro primeiras tarefas.</p>${form === 'recomecar' ? '<p><b>Isso não pode ser desfeito. Apagar tudo?</b></p><div class="op-botoes"><button class="op-ruim" data-a="apagar">Apagar e recomeçar</button><button class="op-leve" data-a="cancelar">Cancelar</button></div>' : '<button class="op-leve" data-a="recomecar">Recomeçar o ensaio</button>'}</div>`;
  }
  function verNova() {
    const m = catalogo.modelos.find((x) => x.id === rascunho.modelo), op = (l) => l.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join('');
    return `<button class="op-voltar" data-a="voltar">Voltar</button><h3 class="op-titulo">Criar tarefa</h3><form class="op-form" novalidate>
      <label>Usar uma tarefa pronta<select name="modelo" data-r="modelo"><option value="">Não, vou escrever o pedido</option>${op(catalogo.modelos.map((x) => [x.id, `${nome(x.responsavel)}: ${x.titulo}`]))}</select></label>
      ${m ? `<div class="op-resumo"><p>${esc(m.detalhe)}</p><p><b>Pronto quando:</b> ${esc(m.pronto)}</p><p><b>${nome(m.responsavel)}</b> · ${catalogo.acoes[m.acao].nome}</p></div>` : `<label>O que precisa ser feito<input name="titulo" data-r="titulo" maxlength="120" required></label>
      <label>O que precisa ter e para quem é<textarea name="detalhe" data-r="detalhe" rows="4" maxlength="2000"></textarea><small>Sem isto, o funcionário para e pergunta.</small></label>
      <label>Pronto quando<input name="pronto" data-r="pronto" maxlength="400"><small>Se ficar vazio, a Bia completa.</small></label>
      <div class="op-dois"><label>Quem faz<select name="responsavel" data-r="responsavel">${op(estado.cadeiras.map((c) => [c.id, `${c.nome}, ${c.cargo.toLowerCase()}`]))}</select></label><label>Tipo<select name="acao" data-r="acao">${op(Object.entries(catalogo.acoes).map(([k, a]) => [k, a.nome]))}</select></label></div>`}
      <label>Prazo<input type="date" name="prazo" data-r="prazo" min="${estado.hoje}"><small>Se ficar vazio, são três dias úteis.</small></label>
      <button class="op-forte larga" type="submit">Criar e chamar ${m ? nome(m.responsavel) : 'o funcionário'}</button><p class="op-nota">${m ? 'O texto desta tarefa já está escrito.' : 'Neste ensaio não há IA: a entrega de um pedido livre é um rascunho montado com as suas palavras.'}</p></form>`;
  }
  function verTarefa() {
    if (!detalhe) return '<p class="op-nota">Abrindo a tarefa.</p>'; const { tarefa: t, entregas, aprovacoes, eventos } = detalhe, e = entregas.find((x) => x.versao === versao) ?? entregas[0], sai = catalogo.acoes[t.acao].sai;
    const passos = [['a_fazer', 'A fazer'], ['fazendo', 'Fazendo'], ['revisao', 'Revisão'], ...(sai ? [['aguardando', 'Você']] : []), ['concluida', 'Concluída']], onde = passos.findIndex(([k]) => k === (t.estado === 'espera_vaga' ? 'aguardando' : t.estado === 'travada' ? 'fazendo' : t.estado === 'recusada' ? 'aguardando' : t.estado));
    let h = `<button class="op-voltar" data-a="voltar">Voltar</button><p class="op-sobre">${nome(t.responsavel)} · ${catalogo.acoes[t.acao].nome}</p><h3 class="op-titulo">${esc(t.titulo)}</h3>
      <ol class="op-passos">${passos.map(([, n], i) => `<li class="${i < onde || t.estado === 'concluida' ? 'feito' : i === onde ? 'aqui' : ''}" ${i === onde ? 'aria-current="step"' : ''}>${n}</li>`).join('')}</ol>${['travada', 'recusada', 'espera_vaga'].includes(t.estado) ? `<p>${selo(t.estado)}</p>` : ''}`;
    if (t.estado === 'travada') h += `<section class="op-decisao presa"><h4>${nome(t.responsavel)} precisa de você</h4><p>${esc(t.motivo)}</p>${campo(`o${t.id}`, `<label>A sua orientação<textarea rows="3" maxlength="2000"></textarea></label>`)}<div class="op-botoes"><button class="op-forte" data-a="destravar">Destravar</button><button class="op-leve" data-a="encerrar">Encerrar sem concluir</button></div></section>`;
    if (e) {
      const volta = aprovacoes.filter((a) => a.versao === e.versao);
      h += `<section class="op-entrega">${entregas.length > 1 ? `<div class="op-versoes" role="group" aria-label="Versões">${[...entregas].reverse().map((x) => `<button data-versao="${x.versao}" aria-pressed="${x === e}">Versão ${x.versao}</button>`).join('')}</div>` : ''}${e.mudou ? `<p class="op-mudou"><b>O que mudou:</b> ${esc(e.mudou)}</p>` : ''}${peca(e.peca, `Peça de ${t.titulo}`)}<div class="op-prosa">${prosa(e.corpo)}</div></section>
        ${volta.map((a) => `<blockquote><b>${nome(a.quem)} ${{ aprovar: 'aprovou', ajuste: 'pediu ajuste', recusar: 'recusou' }[a.resposta]}.</b> ${esc(a.comentario)}</blockquote>`).join('')}${e.apoio ? `<details class="op-apoio"><summary>O que ${nome(estado.cadeiras.find((c) => c.id === t.responsavel).assistente)} preparou</summary><p>${esc(e.apoio)}</p></details>` : ''}`;
      if (t.estado === 'aguardando' && e === entregas[0]) h += `<section class="op-decisao"><h4>A sua resposta</h4>${campo(`c${t.id}`, `<label>Comentário<textarea rows="3" maxlength="2000"></textarea><small>Obrigatório para pedir ajuste. ${t.voltas_diretor ? 'É a segunda devolução: a tarefa vai travar até você dar uma orientação.' : 'Neste ensaio, a nova versão já está escrita e não segue o seu comentário ao pé da letra.'}</small></label>`)}<div class="op-botoes"><button class="op-forte" data-d="aprovar">Aprovar</button><button class="op-leve" data-d="ajuste">Pedir ajuste</button><button class="op-leve" data-d="recusar">Recusar</button></div><p class="op-nota">Aprovar só conclui a tarefa aqui. Nada é publicado nem enviado.</p></section>`;
    }
    return `${h}<section class="op-ficha"><h4>O pedido</h4>${t.detalhe ? `<p>${esc(t.detalhe)}</p>` : ''}${t.orientacao ? `<p><b>A sua orientação:</b> ${esc(t.orientacao)}</p>` : ''}${t.pronto ? `<p><b>Pronto quando:</b> ${esc(t.pronto)}</p>` : ''}<p>Prazo ${dataBr(t.prazo)}. Quem revisa: ${nome(t.revisor)}.</p></section><h4 class="op-grupo">Caminho até aqui</h4><ol class="op-linha">${eventos.map((x) => evento(x, true)).join('')}</ol>`;
  }

  const ABAS = [['fila', 'Fila'], ['tarefas', 'Tarefas'], ['historico', 'Histórico'], ['rotina', 'Rotina']];
  const FASE = { plano: 'Rui monta o plano', espera: 'O trabalho começa às 9h', trabalho: 'Dia em andamento', resumo: 'Rui escreve o resumo' };
  function pintar() {
    if (!estado || !catalogo) return; const b = $('[data-a=dia]'), n = de('aguardando').length, presas = de('travada').length;
    $('.op-dia').textContent = estado.dia ? `${diaBr(estado.dia.dia)}. ${FASE[estado.dia.fase]}` : `Fora do expediente. Próximo dia: ${diaBr(estado.proximo)}`; b.textContent = estado.dia ? 'Dia em andamento' : 'Rodar o dia'; b.disabled = !!estado.dia;
    const abas = ABAS.map(([id, t]) => `<button data-aba="${id}" ${aba === id && !aberta && form !== 'nova' ? 'aria-current="page"' : ''}>${t}${id === 'fila' && n ? `<i title="Esperando a sua resposta">${n}</i>` : ''}${id === 'fila' && presas ? `<i class="ruim" title="Travadas">${presas}</i>` : ''}</button>`).join(''); if ($('.op-abas').dataset.k !== abas) { $('.op-abas').innerHTML = abas; $('.op-abas').dataset.k = abas; }
    const html = form === 'nova' ? verNova() : aberta ? verTarefa() : { fila: verFila, tarefas: verTarefas, historico: verHistorico, rotina: verRotina }[aba](); if (html === pintada) return;
    // guarda onde você estava digitando e o que estava aberto antes de redesenhar
    const f = document.activeElement, chave = corpo.contains(f) ? f.dataset.r ?? null : null, pos = chave && 'selectionStart' in f ? [f.selectionStart, f.selectionEnd] : null, topo = corpo.scrollTop, abertos = [...corpo.querySelectorAll('details')].map((d) => d.open);
    pintada = html; corpo.innerHTML = html; corpo.querySelectorAll('[data-r]').forEach((c) => { if (rascunho[c.dataset.r] !== undefined) c.value = rascunho[c.dataset.r]; }); corpo.scrollTop = topo; const D = corpo.querySelectorAll('details'); if (D.length === abertos.length) D.forEach((d, i) => { d.open = abertos[i]; });
    if (chave) { const novo = corpo.querySelector(`[data-r="${chave}"]`); novo?.focus({ preventScroll: true }); if (pos?.[0] != null) try { novo?.setSelectionRange(...pos); } catch { /* campo sem seleção */ } }
  }

  // ---------- cliques ----------
  const naForm = () => { form = 'nova'; aberta = null; rascunho.responsavel ??= estado.cadeiras[0].id; rascunho.acao ??= 'interna'; };
  const ACOES = {
    dia: () => agir('dia', {}), nova: () => ir(naForm), voltar: () => ir(() => { form = aberta = null; aoEscolher(null); }), recomecar: () => ir(() => { form = 'recomecar'; }), cancelar: () => ir(() => { form = null; }),
    apagar: () => agir('recomecar', { confirma: 'RECOMEÇAR' }, () => { for (const k in rascunho) delete rascunho[k]; form = aberta = null; aba = 'fila'; ultimo = null; }),
    mais: async () => { limite += 60; if (extra.eventos.length < limite) { const m = await pedir(`historico?antes=${extra.eventos.at(-1).id}`); extra.eventos.push(...m.eventos); } pintar(); },
    destravar: () => { const id = aberta; return agir(`tarefas/${id}/destravar`, { orientacao: rascunho[`o${id}`] }, () => { delete rascunho[`o${id}`]; corpo.scrollTop = 0; }); }, encerrar: () => agir(`tarefas/${aberta}/encerrar`, {}),
  };
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !estado || !catalogo) return; const { a, aba: x, tarefa, versao: v, d } = b.dataset;
    if (x) return ir(() => { aba = x; form = aberta = null; limite = 60; aoEscolher(null); }); if (tarefa) return abrir(+tarefa); if (v) { versao = +v; return pintar(); }
    if (d) { const id = aberta; return agir(`tarefas/${id}/decisao`, { resposta: d, comentario: rascunho[`c${id}`], versao: detalhe.entregas[0].versao }, () => { delete rascunho[`c${id}`]; versao = null; corpo.scrollTop = 0; if (d !== 'ajuste' && de('aguardando').length > 1) { aberta = null; aba = 'fila'; aoEscolher(null); } }); }
    if (a) ACOES[a]?.();
  });
  raiz.addEventListener('input', (e) => { const k = e.target.dataset.r; if (k) rascunho[k] = e.target.value; if (k === 'modelo') pintar(); });
  raiz.addEventListener('change', (e) => { if (e.target.dataset.a === 'horario') agir('horario', { ligado: e.target.checked }); });
  raiz.addEventListener('submit', (e) => { e.preventDefault(); const { modelo, titulo, detalhe: d, pronto, responsavel, acao, prazo } = rascunho; agir('tarefas', modelo ? { modelo, prazo } : { titulo, detalhe: d, pronto, responsavel, acao, prazo }, (r) => { for (const k of ['modelo', 'titulo', 'detalhe', 'pronto', 'prazo']) delete rascunho[k]; form = null; aberta = r.id; detalhe = null; versao = null; }); });

  // com a aba escondida, consulta mais devagar
  let relogio; (async function bater() { if (!catalogo) try { catalogo = await pedir('catalogo'); } catch { /* tenta de novo na próxima */ } await atualizar(); relogio = setTimeout(bater, document.hidden ? 5000 : 900); })();
  return {
    /** clique em alguém na cena: abre a tarefa mais importante dessa pessoa */
    pessoa(id) { if (!estado) return; const minhas = estado.tarefas.filter((t) => t.responsavel === id), t = ['aguardando', 'travada', 'fazendo', 'revisao', 'espera_vaga', 'a_fazer'].map((e) => minhas.find((x) => x.estado === e)).find(Boolean); if (t) abrir(t.id); else { ir(() => { form = aberta = null; aba = 'tarefas'; }); aoEscolher(id); } },
    voltar() { if (aberta || form) ACOES.voltar(); }, get estado() { return estado; }, parar() { clearTimeout(relogio); },
  };
}
