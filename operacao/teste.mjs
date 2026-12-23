// node --test operacao/teste.mjs   (usa um banco temporário; não toca no ensaio)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBanco } from './banco.js';
import { criarMotor } from './motor.js';
import { criarRespostas, FONTES } from './respostas.js';

const tempos = { descrever: 1, assistente: 1, producao: 1, revisao: 1, plano: 1, resumo: 1 };
const novo = (arquivo = ':memory:', o = {}) => criarMotor({ banco: abrirBanco(arquivo), respostas: criarRespostas(), tempos, ...o });
const ate = async (m, f, nome = 'condição') => { for (let i = 0; i < 600; i++) { const e = m.estado(); if (f(e)) return e; await new Promise((ok) => setTimeout(ok, 5)); } throw new Error(`não chegou: ${nome} ${JSON.stringify(m.estado().tarefas.map((t) => [t.titulo, t.estado]))}`); };
const parado = (m) => ate(m, (e) => !e.dia && !e.emCurso.length && !e.rotina && !e.tarefas.some((t) => ['fazendo', 'revisao'].includes(t.estado)), 'equipe parada');
const da = (e, titulo) => e.tarefas.find((t) => t.titulo.startsWith(titulo));
const tipos = (m, id) => m.tarefa(id).eventos.map((x) => x.tipo);

test('o dia leva as quatro primeiras tarefas pelo caminho, com devolução do colega', async () => {
  const m = novo(); m.rodarDia(); assert.throws(() => m.rodarDia(), /andamento/); const e = await parado(m);
  assert.deepEqual(['Descrever', 'Montar', 'Escrever', 'Desenhar'].map((t) => da(e, t).estado), ['aguardando', 'concluida', 'aguardando', 'aguardando']);
  assert.equal(da(e, 'Escrever').versao, 2);
  assert.deepEqual(tipos(m, da(e, 'Montar').id), ['tarefa_criada', 'tarefa_iniciada', 'assistente_chamado', 'assistente_entregou', 'entrega_pronta', 'mudou_de_maos', 'revisao_iniciada', 'revisao_aprovada', 'concluida']);
  const [d] = m.dias().dias; assert.match(d.plano, /Bia/); assert.match(d.resumo, /R\$\s0,00/); m.parar();
});

test('ajuste do diretor refaz, aprovar conclui, versão antiga é recusada', async () => {
  const m = novo(); m.rodarDia(); let e = await parado(m); const { id } = da(e, 'Descrever');
  assert.throws(() => m.decidir(id, { resposta: 'ajuste', versao: 1 }), /precisa mudar/); m.decidir(id, { resposta: 'ajuste', comentario: 'mais curto', versao: 1 });
  e = await ate(m, (x) => da(x, 'Descrever').estado === 'aguardando' && da(x, 'Descrever').versao === 2); assert.throws(() => m.decidir(id, { resposta: 'aprovar', versao: 1 }), /mais nova/);
  m.decidir(id, { resposta: 'aprovar', versao: 2 }); assert.equal(m.tarefa(id).tarefa.estado, 'concluida'); assert.throws(() => m.decidir(id, { resposta: 'aprovar', versao: 2 }), /não está mais/);
  assert.notEqual(m.tarefa(id).entregas[0].corpo, m.tarefa(id).entregas[1].corpo); m.parar();
});

test('duas devoluções travam; a orientação destrava', async () => {
  const m = novo(); m.rodarDia(); const e = await parado(m), { id } = da(e, 'Desenhar');
  m.decidir(id, { resposta: 'ajuste', comentario: 'a', versao: 1 }); await ate(m, (x) => da(x, 'Desenhar').estado === 'aguardando'); m.decidir(id, { resposta: 'ajuste', comentario: 'b', versao: 2 });
  assert.equal(m.tarefa(id).tarefa.estado, 'travada'); await new Promise((ok) => setTimeout(ok, 40)); assert.equal(m.tarefa(id).entregas.length, 2);
  m.destravar(id, { orientacao: 'use a pergunta' }); await ate(m, (x) => da(x, 'Desenhar').estado === 'aguardando' && da(x, 'Desenhar').versao === 3); m.parar();
});

test('a fila para em cinco, o trabalho interno segue e a vaga puxa o próximo', async () => {
  const m = novo(); for (let i = 0; i < 5; i++) for (const responsavel of ['maya', 'lia']) m.criarTarefa({ titulo: `Peça ${i} ${responsavel}`, detalhe: 'um texto', pronto: 'lido', responsavel, acao: 'publicar' });
  let maior = 0; const olho = setInterval(() => { maior = Math.max(maior, m.estado().tarefas.filter((t) => t.estado === 'aguardando').length); }, 1);
  await parado(m); m.criarTarefa({ titulo: 'Organizar arquivos', detalhe: 'pastas', pronto: 'ok', responsavel: 'maya', acao: 'interna' }); m.rodarDia(); let e = await parado(m); clearInterval(olho);
  assert.ok(maior <= 5); assert.equal(e.tarefas.filter((t) => t.estado === 'aguardando').length, 5); assert.equal(da(e, 'Organizar').estado, 'concluida'); assert.ok(e.tarefas.some((t) => t.estado === 'a_fazer'));
  const espera = e.tarefas.filter((t) => t.estado === 'espera_vaga').length, t = e.tarefas.find((x) => x.estado === 'aguardando'); m.decidir(t.id, { resposta: 'aprovar', versao: t.versao }); e = await ate(m, (x) => x.tarefas.find((y) => y.id === t.id).estado === 'concluida' && x.tarefas.filter((y) => y.estado === 'aguardando').length === 5, 'vaga preenchida');
  assert.ok(e.tarefas.filter((x) => x.estado === 'espera_vaga').length <= espera); m.parar();
});

test('fechar no meio e abrir de novo continua do mesmo ponto; recomeçar exige confirmação', async () => {
  const pasta = mkdtempSync(join(tmpdir(), 'office-')), arq = join(pasta, 'a.db'); let m = novo(arq, { tempos: { ...tempos, producao: 60 } }); m.rodarDia(); await ate(m, (e) => e.emCurso.some((x) => x.etapa === 'producao')); m.parar();
  m = novo(arq); const e = await parado(m); assert.equal(da(e, 'Descrever').estado, 'aguardando'); assert.equal(tipos(m, da(e, 'Descrever').id).filter((t) => t === 'assistente_chamado').length, 1); m.parar();
  m = novo(arq); assert.equal(da(m.estado(), 'Montar').estado, 'concluida'); const antes = m.estado().ensaio; assert.throws(() => m.recomecar('sim'), /confirmar/); assert.equal(da(m.estado(), 'Montar').estado, 'concluida');
  m.recomecar('RECOMEÇAR'); assert.ok(m.estado().tarefas.every((t) => t.estado === 'a_fazer')); assert.equal(m.estado().tarefas.length, 4); assert.notEqual(m.estado().ensaio, antes); m.parar(); rmSync(pasta, { recursive: true });
});

test('recomeçar no meio do trabalho não deixa resto', async () => { const m = novo(':memory:', { tempos: { ...tempos, assistente: 40 } }); m.rodarDia(); await ate(m, (e) => e.emCurso.length > 1); m.recomecar('RECOMEÇAR'); await new Promise((ok) => setTimeout(ok, 80)); const e = m.estado(); assert.ok(!e.emCurso.length && !e.dia && e.tarefas.every((t) => t.estado === 'a_fazer')); m.rodarDia(); await parado(m); m.parar(); });

test('falta de informação vira pergunta; falha repetida trava', async () => {
  const m = novo(), { id } = m.criarTarefa({ modelo: 'preco' }); await ate(m, () => m.tarefa(id).tarefa.estado === 'travada'); assert.match(m.tarefa(id).tarefa.motivo, /gratuito ou pago/);
  m.destravar(id, { orientacao: 'Gratuito.' }); await ate(m, () => m.tarefa(id).tarefa.estado === 'aguardando'); assert.match(m.tarefa(id).entregas[0].corpo, /Gratuito\./); m.parar();
  const aviso = console.warn; console.warn = () => {}; const x = novo(':memory:', { respostas: criarRespostas({ prontas: { ...FONTES.prontas, produzir: async () => { throw new Error('sem conexão'); } } }) }), r = x.criarTarefa({ modelo: 'posts' });
  await ate(x, () => x.tarefa(r.id).tarefa.estado === 'travada'); assert.match(x.tarefa(r.id).tarefa.motivo, /Duas tentativas/); console.warn = aviso; x.parar();
});

test('segunda tem objetivo, sexta fecha a semana, fim de semana é pulado', async () => {
  const m = novo(':memory:', { relogio: () => new Date('2027-01-08T10:00:00') }); assert.equal(m.rodarDia().dia, '2027-01-08'); await parado(m); assert.match(m.dias().dias[0].resumo, /## A semana/);
  assert.equal(m.rodarDia().dia, '2027-01-11'); const e = await parado(m); assert.equal(da(e, 'Objetivo e prioridades').estado, 'aguardando'); m.parar();
});

test('horário real abre às 8h30, trabalha às 9h e resume às 17h30', async () => {
  let h = '08:00'; const m = novo(':memory:', { relogio: () => new Date(`2027-01-06T${h}:00`) }), bater = () => m.horarioReal(true); bater(); assert.equal(m.estado().dia, null);
  h = '08:31'; bater(); await ate(m, (e) => e.dia?.fase === 'espera'); assert.ok(m.estado().tarefas.every((t) => t.estado === 'a_fazer')); h = '09:01'; bater(); await ate(m, (e) => da(e, 'Descrever').estado === 'aguardando' && !e.emCurso.length);
  assert.equal(m.estado().dia.fase, 'trabalho'); h = '17:31'; bater(); await ate(m, (e) => !e.dia); bater(); assert.equal(m.estado().dia, null); m.parar();
});
