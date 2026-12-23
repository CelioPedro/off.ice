import { naMesa } from '../passeio.js';

// O que a cena mostra em cada situação (a tabela "O que aconteceu / O que se vê" do documento) e por onde se anda.
// Este arquivo não usa three.js: dá para testar sem abrir o navegador.

/** situação -> onde a pessoa fica, gestos que se alternam e o texto da etiqueta */
export const CENAS = {
  conversa: { gestos: ['falar', 'ouvir'], texto: (t, x) => (x.revisor ? `Revisa: ${t.titulo}` : `Mostra: ${t.titulo}`) }, // revisão em curso: os dois conversam
  assistente: { lugar: 'mesa', gestos: ['ouvir'], texto: (t) => `Com ${t.ajudante}: ${t.titulo}` }, // assistente chamado: o robô vai até a mesa
  trabalho: { lugar: 'mesa', gestos: { bia: ['digitar', 'desenhar', 'pensar'], rui: ['digitar', 'digitar', 'pensar'], lia: ['desenhar', 'desenhar', 'avaliar'], maya: ['digitar', 'celular', 'digitar'] }, texto: (t) => t.titulo },
  rotina: { lugar: 'mesa', gestos: ['digitar'], texto: (t) => t.titulo },
  aguardando: { lugar: 'reuniao', gestos: ['posar'], texto: (t) => `Espera você: ${t.titulo}`, aviso: 'espera' },
  travada: { lugar: 'mesa', gestos: ['pensar'], texto: (t) => `Travada: ${t.motivo}`, aviso: 'travada' },
  revisar: { lugar: 'mesa', gestos: ['posar'], texto: (t) => `Espera revisão: ${t.titulo}` },
  lista: { lugar: 'mesa', gestos: ['posar'], texto: (t, x) => (x.n > 1 ? `${x.n} tarefas na lista` : '1 tarefa na lista') },
  livre: { lugar: 'copa', gestos: ['beber'], texto: () => 'Sem tarefa' }, // sem tarefa: pausa na copa
};

/** a situação de um funcionário, só a partir do que está gravado no banco */
export function situacaoDe(estado, id) {
  const minhas = estado.tarefas.filter((t) => t.responsavel === id), em = (e) => minhas.find((t) => t.estado === e), c = estado.cadeiras.find((x) => x.id === id), passo = (t) => estado.emCurso.find((x) => x.tarefa === t.id)?.etapa;
  const conversa = estado.tarefas.find((t) => passo(t) === 'revisao' && (t.responsavel === id || t.revisor === id)); if (conversa) return { tipo: 'conversa', tarefa: conversa, lugar: conversa.revisor === id ? `mesa-${id}` : `visita-${conversa.revisor}`, revisor: conversa.revisor === id, com: conversa.revisor === id ? conversa.responsavel : conversa.revisor };
  const fim = (tipo, tarefa, mais) => ({ tipo, tarefa, lugar: `${CENAS[tipo].lugar}-${id}`, ...mais });
  const descreve = id === 'bia' && estado.tarefas.find((t) => passo(t) === 'descrever'); if (descreve) return fim('rotina', { titulo: `Descreve: ${descreve.titulo}` });
  if (id === 'rui' && estado.rotina) return fim('rotina', { titulo: estado.rotina === 'plano' ? 'Monta o plano do dia' : 'Escreve o resumo do dia' });
  const feita = em('fazendo'); if (feita) return passo(feita) === 'assistente' ? fim('assistente', { ...feita, ajudante: c.assistente_nome }, { robo: c.assistente }) : fim('trabalho', feita);
  const r = em('revisao'); if (r) return fim('revisar', r);
  const n = minhas.filter((t) => t.estado === 'a_fazer').length, espera = em('aguardando') ?? em('espera_vaga'); if (espera) return fim('aguardando', espera);
  const presa = em('travada'); if (presa) return fim('travada', presa);
  return n ? fim('lista', null, { n }) : fim('livre', null);
}

// ---------- planta: pontos de passagem [x, z] e as ligações entre eles ----------
const PONTOS = {
  // corredor de cima, lateral direita e corredor de baixo
  c0: [0.6, 4.2], c1: [0.9, 4.2], c2: [7.1, 4.2], c3: [12.55, 4.2], c4: [14.95, 4.2], c5: [15.7, 4.2], c6: [16.7, 4.2], s0: [1.4, 11.9], s1: [3.7, 11.9], s2: [9.5, 11.9], s3: [12.1, 11.9], s4: [15.55, 11.9], s5: [16.7, 11.9],
  // comercial (só passagem), estratégia
  w0: [0.9, 5.2], w1: [0.7, 6.0], w2: [0.7, 8.75], w3: [0.7, 10.5], w4: [1.4, 11.0], e0: [7.1, 5.2], e1: [7.0, 6.6],
  l0: [0.6, 3.25], l1: [0.45, 2.25], l2: [-0.75, 2.2], l3: [-0.75, 1.3], l4: [-0.5, 0.8], l5: [-0.25, -0.5], // criação, até a Lia
  b0: [14.95, 3.25], b1: [14.6, 1.5], b2: [14.6, -2.2], b3: [16.5, -1.95], b4: [16.5, -1.0], // sala da Bia
  r0: [15.7, 5.2], r1: [15.65, 5.85], r2: [15.65, 6.6], r3: [15.65, 8.3], r4: [15.75, 9.3], r5: [15.75, 11.0], // operações
  m0: [12.55, 5.2], m1: [12.1, 6.7], m2: [11.3, 6.7], m3: [12.1, 8.45], m4: [11.75, 11.0], // marketing
  n0: [4.0, 12.85], n1: [4.05, 13.4], n2: [5.05, 12.85], n3: [5.95, 12.85], n4: [6.85, 12.85], // reunião
  k0: [9.5, 13.2], k1: [11.95, 12.6], k2: [11.3, 13.0], k3: [11.3, 14.1], // copa
};
const LIGACOES = `c0-c1 c1-c2 c2-c3 c3-c4 c4-c5 c5-c6 c6-s5 s0-s1 s1-s2 s2-s3 s3-s4 s4-s5 c1-w0 w0-w1 w1-w2 w2-w3 w3-w4 w4-s0 c2-e0 e0-e1 c0-l0 l0-l1 l1-l2 l2-l3 l3-l4 l4-l5 c4-b0 b0-b1 b1-b2 b2-b3 b3-b4
  c5-r0 r0-r1 r1-r2 r2-r3 r3-r4 r4-r5 r5-s4 c3-m0 m0-m1 m1-m2 m1-m3 m3-m4 m4-s3 s1-n0 n0-n1 n0-n2 n2-n3 n3-n4 s2-k0 s3-k1 k1-k2 k2-k3
  mesa-lia>l5 visita-lia>l3 mesa-bia>b4 visita-bia>b0 mesa-rui>r2 visita-rui>r3 mesa-maya>m2 visita-maya>m3 reuniao-bia>n1 reuniao-rui>n2 reuniao-lia>n3 reuniao-maya>n4 copa-bia>k1 copa-rui>k3 copa-lia>k0 copa-maya>k0
  casa-nix>pede-lia pede-lia>l5 casa-eco>pede-maya casa-bip>w2 pede-rui>r1 casa-lume>e1 pede-bia>b3`.split(/\s+/).map((l) => (l.includes('>') ? l.split('>') : l.split('-')));

/** lugares onde se para. giro: para onde olha; sentar: há cadeira */
export function montarLugares(postos) {
  const L = Object.fromEntries(Object.entries(PONTOS).map(([k, [x, z]]) => [k, { x, z }]));
  const por = (k, x, z, giro, sentar = false) => { L[k] = { x, z, giro, sentar }; };
  for (const id in postos) { const p = postos[id]; por(`mesa-${id}`, p.x, p.z, p.giro, true); const v = naMesa(p, 0.1, 1.85); if (id === 'rui' || id === 'maya') v.z = p.z + 1.72; por(`visita-${id}`, v.x, v.z, Math.atan2(p.x - v.x, p.z - v.z)); }
  por('reuniao-bia', 4.05, 14.15, Math.PI / 2, true); por('reuniao-rui', 5.05, 13.2, 0.1, true); por('reuniao-lia', 5.95, 13.2, -0.12, true); por('reuniao-maya', 6.85, 13.2, 0.08, true);
  por('copa-bia', 11.95, 13.35, Math.PI / 2); por('copa-rui', 11.95, 14.3, Math.PI / 2); por('copa-lia', 9.5, 14.1, Math.PI / 2); por('copa-maya', 10.1, 12.98, 0.15);
  por('casa-nix', 1.6, -1.35, 0.8); por('casa-eco', 8.75, 5.95, 0.7); por('casa-bip', 1.7, 8.75, 0.7); por('casa-lume', 6.65, 8.5, 0.7); por('pede-lia', -0.6, -1.3); por('pede-maya', 9.4, 6.5); por('pede-rui', 15.6, 6.3); por('pede-bia', 16.95, -1.3);
  return L;
}
/** caminho mais curto entre dois pontos da planta, já com os dois extremos */
export function rota(L, de, para) {
  const custo = { [de]: 0 }, antes = {}, falta = new Set([de]), feito = new Set();
  while (falta.size) {
    const k = [...falta].reduce((a, b) => (custo[b] < custo[a] ? b : a)); if (k === para) break; falta.delete(k); feito.add(k);
    for (const [a, b] of LIGACOES) { const v = a === k ? b : b === k ? a : null; if (!v || feito.has(v) || !L[v]) continue; const c = custo[k] + Math.hypot(L[v].x - L[k].x, L[v].z - L[k].z); if (c < (custo[v] ?? Infinity)) { custo[v] = c; antes[v] = k; falta.add(v); } }
  }
  if (custo[para] === undefined) return null; const r = [para]; while (r[0] !== de) r.unshift(antes[r[0]]); return r;
}
