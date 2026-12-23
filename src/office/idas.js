import { naMesa, andarilho, caminhar } from './passeio.js';

// Pequenas saídas da mesa: café na copa, reunião com cliente, gravação no estúdio.
// O Rui não entra: as viagens dele entre os setores já ocupam a sprint inteira.
// periodo e inicio em segundos; fica: tempo no destino; rota: pontos de ida a partir da mesa (a volta é o caminho inverso).
const COPA_A = { x: 11.95, z: 13.35, giro: Math.PI / 2 }, COPA_B = { x: 11.95, z: 14.3, giro: Math.PI / 2 }, MESA_ALTA = { x: 9.5, z: 14.1, giro: Math.PI / 2 };
export const IDAS = [
  { id: 'vitor', periodo: 120, inicio: 30, fica: 24, gesto: 'falar', sentar: true, onde: 'reuniao', texto: 'Vitor faz uma reunião por vídeo com um cliente', rota: [[-2.45, 11.0], [1.4, 11.0], [1.4, 11.9], [3.7, 11.9], [4.05, 13.4]], fim: { x: 4.05, z: 14.15, giro: Math.PI / 2 } },
  { id: 'sofia', periodo: 95, inicio: 10, fica: 13, gesto: 'beber', onde: 'copa', texto: 'Sofia pega um café', rota: [[3.4, 11.0], [6.95, 11.0], [6.95, 11.9], [9.5, 11.9], [9.5, 13.2]], fim: MESA_ALTA },
  { id: 'maya', saida: [[11.17, 6.7]], periodo: 140, inicio: 70, fica: 22, gesto: 'falar', sentar: true, onde: 'estudio', texto: 'Maya grava um vídeo no estúdio', rota: [[11.75, 6.7], [11.75, 11.0], [12.1, 11.9], [17.0, 11.9], [17.0, 14.95], [14.55, 14.95]], fim: { x: 14.55, z: 14.2, giro: Math.PI / 2 } },
  { id: 'helena', saida: [[15.22, 9.3]], periodo: 182, inicio: 82, fica: 14, gesto: 'beber', onde: 'copa', texto: 'Helena faz uma pausa para o café', rota: [[15.75, 9.3], [15.75, 11.0], [15.55, 11.9], [12.0, 11.9], [11.35, 12.6], [11.3, 14.1]], fim: COPA_B },
  { id: 'leo', saida: [[11.17, 9.5]], periodo: 182, inicio: 100, fica: 12, gesto: 'beber', onde: 'copa', texto: 'Leo pega um café', rota: [[11.75, 9.5], [11.75, 11.0], [12.1, 11.9], [11.95, 12.6]], fim: COPA_A },
];

export function createIdas({ equipe, sprint, livre }) {
  const est = IDAS.map((d) => ({ ...d, a: andarilho(equipe.find((p) => p.look.id === d.id)), fase: 'mesa', resta: 0, ultimo: -1 }));
  for (const e of est) { const p = e.a.p, s = p.look.posto; e.ida = [...(e.saida ? e.saida.map(([x, z]) => ({ x, z })) : [naMesa(s, 0.62, 0), naMesa(s, 0.62, -0.95)]), ...e.rota.map(([x, z]) => ({ x, z })), { ...e.fim, fim: true }]; e.volta = [...e.ida.slice(0, -1).reverse(), { x: s.x, z: s.z, fim: true }]; }
  const api = {
    legenda: '', ocupados: new Set(),
    /** gesto pedido a alguém que saiu da mesa; null quando a pessoa está na rotina */
    gesto: (id) => { const e = est.find((x) => x.id === id); return e && e.fase !== 'mesa' ? e.modo : null; },
    fora: (id) => est.some((x) => x.id === id && x.fase !== 'mesa'),
    /** lugar ocupado agora: copa, reuniao ou estudio */
    em: (onde) => est.filter((x) => x.onde === onde && x.fase === 'la').map((x) => x.id),
    update(dt) {
      api.legenda = ''; const tempo = sprint.tempo;
      for (const e of est) {
        const p = e.a.p, ciclo = Math.floor((tempo - e.inicio) / e.periodo);
        // há alguns segundos de folga para sair, caso a pessoa esteja ocupada na hora marcada
        if (e.fase === 'mesa' && ciclo > e.ultimo && (tempo - e.inicio) % e.periodo < 14 && p.sentado && livre(e.id)) { e.ultimo = ciclo; e.fase = 'indo'; e.a.rota = e.ida.map((q) => ({ ...q })); e.a.giro = null; }
        if (e.fase === 'mesa') continue;
        caminhar(e.a, dt, e.fase === 'voltando'); e.modo = 'andar';
        if (e.fase === 'indo' && !e.a.rota.length) { e.fase = 'la'; e.resta = e.fica; }
        if (e.fase === 'la') {
          e.a.giro = e.fim.giro; p.sentado = !!e.sentar; e.resta -= dt; e.modo = e.gesto; api.legenda = e.texto;
          // quem está na copa conversa com quem chegou antes
          const outro = est.find((x) => x !== e && x.onde === e.onde && x.fase === 'la'); p.olhar = outro ? outro.a.p.root.position : null; if (outro && e.gesto === 'beber') e.modo = Math.floor(tempo / 3 + (e.id < outro.id ? 0 : 1)) % 2 ? 'falar' : 'beber';
          if (e.resta <= 0) { e.fase = 'voltando'; p.olhar = null; p.sentado = false; e.a.rota = e.volta.map((q) => ({ ...q })); e.a.giro = null; }
        }
        if (e.fase === 'voltando' && !e.a.rota.length && p.sentado) e.fase = 'mesa';
      }
    },
  };
  return api;
}
