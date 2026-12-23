import * as THREE from 'three';
import { C, canvasTexture } from './materials.js';
import { PROJETOS } from './projetos.js';
import { andarilho, caminhar, naMesa } from './passeio.js';

// Motor da sprint. Tudo que se vê no setor (quadro, reuniões, gestos, legendas, cartão) sai da lista de tarefas abaixo.
// Quando houver sistema de verdade, basta `situacao` passar a ler o servidor: a cena continua igual.
export const COLUNAS = ['A fazer', 'Fazendo', 'Revisão', 'Testes', 'Pronto'];
export const FASES = [
  { id: 'prioridades', nome: 'Prioridades', ini: 0, fim: 16, texto: 'Bia organiza as prioridades' },
  { id: 'planejamento', nome: 'Planejamento', ini: 16, fim: 46, texto: 'Bia apresenta o plano ao time' },
  { id: 'producao', nome: 'Desenvolvimento', ini: 46, fim: 80, texto: 'O time desenvolve as tarefas' },
  { id: 'daily', nome: 'Daily', ini: 80, fim: 106, texto: 'Daily: cada um conta como está' },
  { id: 'producao', nome: 'Desenvolvimento', ini: 106, fim: 146, texto: 'O time conclui as tarefas' },
  { id: 'apresentacao', nome: 'Apresentação', ini: 146, fim: 174, texto: 'O time apresenta a entrega ao cliente' },
  { id: 'fechamento', nome: 'Fechamento', ini: 174, fim: 182, texto: 'Sprint concluída' },
];
const DURACAO = 182, DONOS = { nina: ['Nina', '#b92f53'], davi: ['Davi', '#256a82'] };
// entra: segundo da sprint em que a tarefa chega a cada coluna
const ENTRA = [[24, 48, 60, 66, 73], [27, 49, 64, 70, 77], [30, 61, 111, 117, 125], [33, 65, 115, 122, 131], [36, 112, 125, 130, 137], [39, 116, 129, 135, 143]];

/** Retrato da sprint em um instante: é só isto que o resto do escritório conhece. */
export function situacao(tempo) {
  const numero = 12 + Math.floor(tempo / DURACAO), projeto = PROJETOS[(numero - 12) % PROJETOS.length], t = tempo % DURACAO, i = FASES.findIndex((f) => t < f.fim), fase = FASES[i];
  return { t, numero, projeto, fase, indice: i, progresso: t / DURACAO, tarefas: projeto.tarefas.map((titulo, k) => ({ id: k + 1, titulo, dono: k % 2 ? 'davi' : 'nina', coluna: ENTRA[k].findLastIndex((e) => t >= e), desde: t - (ENTRA[k].findLast((e) => t >= e) ?? 0) })) };
}

const NOMES = { bia: 'Bia', teo: 'Téo', nina: 'Nina', davi: 'Davi', iris: 'Íris' };
// lugares em pé [x, z] em cada reunião, na mesma ordem das mesas para ninguém cruzar o caminho do outro
const RODA = { nina: [5.1, -2.45], davi: [6.05, -1.15], iris: [7.75, -0.8], teo: [9.4, -1.15], bia: [10.2, -2.7] };
const PLATEIA = { nina: [10.7, -2.7], davi: [10.85, -1.25], iris: [12.1, -0.85], teo: [13.3, -1.2], bia: [13.55, -2.55] };
const FALAS = {
  planejamento: [['bia', 8], ['teo', 3.5], ['bia', 6], ['nina', 2.5], ['bia', 30]],
  daily: [['nina', 4], ['davi', 4], ['iris', 4], ['teo', 4], ['bia', 30]],
  apresentacao: [['teo', 5], ['nina', 5], ['bia', 4.5], ['cliente', 4], ['aplauso', 30]],
};

export function createSprint({ equipe, quadro, tv, onChange }) {
  const time = Object.fromEntries(Object.keys(NOMES).map((id) => [id, { ...andarilho(equipe.find((e) => e.look.id === id)), id, destino: 'mesa' }]));
  const telaQ = canvasTexture(1536, 560, () => {}), telaT = canvasTexture(768, 432, () => {}); quadro.material.map = telaQ; tv.material.map = telaT;
  const centro = new THREE.Vector3(), cliente = new THREE.Vector3(12.2, 1.8, -3.4), atividade = {}; let tempo = 0, sit = situacao(0), chave = '', desenho = '', telaTv = '';

  /** sai de lado da cadeira, contorna a mesa e segue; a sala da Bia tem porta nos fundos */
  function mandar(a, destino) {
    if (a.destino === destino) return; const seat = a.p.look.posto, ida = [naMesa(seat, 0.62, 0), naMesa(seat, 0.62, -0.95)], porta = a.id === 'bia' ? [{ x: 14.9, z: -2.45 }, { x: 13.7, z: -2.45 }] : [], daMesa = a.destino === 'mesa';
    a.destino = destino; a.giro = null;
    if (destino === 'mesa') a.rota = [...[...porta].reverse(), ...[...ida].reverse(), { x: seat.x, z: seat.z, fim: true }];
    else { const [x, z] = (destino === 'roda' ? RODA : PLATEIA)[a.id]; a.rota = [...(daMesa ? [...ida, ...porta] : []), { x, z }]; }
  }
  const fala = (id, t) => { let r = t; for (const f of FALAS[id]) { if (r < f[1]) return f[0]; r -= f[1]; } return null; };
  /** o que cada pessoa faz agora, deduzido das tarefas */
  function papel(id) {
    const { fase, t, tarefas } = sit, de = (c, dono) => tarefas.find((x) => x.coluna === c && (!dono || x.dono === dono)), ciclo = Math.floor(t / 5) % 3;
    if (id === 'bia') return fase.id === 'prioridades' ? ['desenhar', 'ordena a lista de prioridades'] : [['digitar', 'desenhar', 'pensar'][ciclo], 'detalha as próximas tarefas'];
    if (id === 'teo') { const x = de(2); return x ? ['digitar', `revisa “${x.titulo}”`] : [ciclo === 1 ? 'pensar' : 'digitar', 'apoia o time e cuida da arquitetura']; }
    if (id === 'iris') { const x = de(3); return x ? ['digitar', `testa “${x.titulo}”`] : [ciclo ? 'digitar' : 'pensar', 'prepara os próximos testes']; }
    const x = de(1, id); return x ? [ciclo === 2 ? 'pensar' : 'digitar', `desenvolve “${x.titulo}”`] : ['digitar', 'estuda a próxima tarefa'];
  }

  function desenharQuadro() {
    const { ctx: g } = telaQ.userData, W = 1536, H = 560, w = W / 5; g.fillStyle = '#fbf4e6'; g.fillRect(0, 0, W, H);
    COLUNAS.forEach((n, i) => { g.fillStyle = i % 2 ? '#e6d9bd' : '#f3e8d0'; g.fillRect(i * w, 0, w, H); g.fillStyle = '#22302f'; g.font = "700 40px 'Gabarito Variable', sans-serif"; g.fillText(n, i * w + 20, 56); });
    // cada cartão desliza da coluna anterior para a nova
    const lugar = (x, c) => { const col = sit.tarefas.filter((y) => y.coluna === c); return col.sort((a, b) => b.desde - a.desde).findIndex((y) => y.id === x.id); };
    for (const x of sit.tarefas) {
      if (x.coluna < 0) continue; const k = THREE.MathUtils.smoothstep(x.desde, 0, 0.9), cx = (x.coluna - (x.coluna ? 1 - k : 0)) * w + 18, cy = 92 + lugar(x, x.coluna) * 76;
      g.globalAlpha = x.coluna ? 1 : k; g.fillStyle = DONOS[x.dono][1]; g.beginPath(); g.roundRect(cx, cy, w - 36, 68, 10); g.fill();
      g.fillStyle = '#ffffff'; g.font = "600 27px 'Gabarito Variable', sans-serif"; g.fillText(x.titulo, cx + 16, cy + 31, w - 66); g.font = "400 22px 'Gabarito Variable', sans-serif"; g.fillText(DONOS[x.dono][0], cx + 16, cy + 58); g.globalAlpha = 1;
    }
    telaQ.needsUpdate = true;
  }
  function desenharTv(modo, feitas) {
    const { ctx: g } = telaT.userData; g.fillStyle = '#15201f'; g.fillRect(0, 0, 768, 432); const txt = (s, x, y, f, c) => { g.fillStyle = c; g.font = `${f} 'Gabarito Variable', sans-serif`; g.fillText(s, x, y); };
    if (modo === 'cliente' || modo === 'aplauso') { // videochamada com o cliente fictício
      g.fillStyle = '#3b6a63'; g.fillRect(24, 24, 450, 384); g.fillStyle = '#e2ad8a'; g.beginPath(); g.arc(249, 190, 74, 0, 7); g.fill(); g.fillStyle = '#3a2418'; g.beginPath(); g.arc(249, 168, 78, Math.PI, 0); g.fill(); g.fillStyle = C.mostarda; g.beginPath(); g.ellipse(249, 392, 150, 108, 0, Math.PI, 0); g.fill();
      g.strokeStyle = '#22302f'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(249, 205, 30, 0.35, Math.PI - 0.35); g.stroke(); for (const x of [-26, 26]) { g.beginPath(); g.arc(249 + x, 190, 6, 0, 7); g.fillStyle = '#22302f'; g.fill(); }
      g.save(); g.beginPath(); g.rect(490, 0, 260, 432); g.clip(); const palavras = sit.projeto.nome.split(' '); txt(palavras[0], 506, 80, '600 34px', C.creme); txt(palavras.slice(1).join(' '), 506, 116, '600 34px', C.creme); g.restore(); txt('Cliente fictício', 506, 154, '400 25px', '#a9c3b8'); txt(modo === 'aplauso' ? 'Aprovado!' : 'Adorei o resultado', 506, 250, '600 30px', C.mostarda);
    } else if (modo === 'demo') { // a loja que o time construiu
      g.fillStyle = C.creme; g.beginPath(); g.roundRect(40, 28, 688, 376, 14); g.fill(); g.fillStyle = sit.projeto.cor; g.fillRect(40, 62, 688, 130); txt(sit.projeto.nome, 70, 136, '700 46px', C.creme); for (let i = 0; i < 3; i++) g.fillStyle = [C.mostarda, C.framboesa, C.petroleo][i], g.beginPath(), g.roundRect(70 + i * 214, 216, 196, 122, 10), g.fill(), g.fillStyle = '#22302f', g.fillRect(70 + i * 214, 352, 130, 12), g.fillRect(70 + i * 214, 374, 80, 10);
    } else { // andamento da sprint
      txt(`Sprint ${sit.numero}`, 44, 84, '700 52px', C.creme); txt(sit.projeto.nome, 44, 132, '500 34px', C.mostarda); txt(`${feitas} de ${sit.tarefas.length} tarefas prontas`, 44, 372, '500 34px', C.creme);
      sit.tarefas.forEach((x, i) => { g.fillStyle = i < feitas ? '#4fd88b' : '#3a524f'; g.beginPath(); g.roundRect(44 + i * 114, 200, 98, 98, 14); g.fill(); });
    }
    telaT.needsUpdate = true;
  }

  const api = {
    atividade, time, get sit() { return sit; }, get tempo() { return tempo; }, legenda: '',
    irPara(t) { tempo = t; },
    update(dt) {
      tempo += dt; sit = situacao(tempo); const { fase, t } = sit, reuniao = FALAS[fase.id], rel = t - fase.ini - 6.5, saindo = fase.fim - t < 0.1;
      const destino = !reuniao || saindo ? 'mesa' : fase.id === 'apresentacao' ? 'tv' : 'roda', quem = reuniao && rel > 0 ? fala(fase.id, rel) : null, orador = time[quem];
      const mexeu = sit.tarefas.some((x) => x.desde < 2.2 && x.coluna >= 0);
      for (const id in time) {
        const a = time[id], { p } = a; mandar(a, destino); caminhar(a, dt, a.destino === 'mesa'); p.olhar = null;
        if (destino === 'mesa') { const [m, x] = papel(id); p.mode = p.sentado ? m : 'andar'; atividade[id] = fase.id === 'fechamento' ? 'volta para a mesa' : x; continue; }
        if (a.rota.length) { p.mode = 'andar'; atividade[id] = 'vai para a reunião'; continue; }
        const foco = quem === id ? (id === 'bia' && fase.id === 'planejamento' ? time.davi.p : time[id === 'iris' ? 'davi' : 'iris'].p).root.position : quem === 'cliente' || quem === 'aplauso' ? cliente : orador?.p.root.position ?? centro.set(...(destino === 'tv' ? [12.1, 0, -1.9] : [7.6, 0, -1.9]));
        // o corpo fica a meio caminho entre o centro da roda e quem fala; a cabeça faz o resto
        const [x, z] = (destino === 'roda' ? RODA : PLATEIA)[id], meio = destino === 'tv' ? [12.1, quem === 'cliente' || quem === 'aplauso' ? -3.4 : -1.9] : [7.6, -1.75]; a.giro = Math.atan2(meio[0] - x, meio[1] - z); p.olhar = foco;
        p.mode = quem === 'aplauso' ? 'aplaudir' : quem === id ? (id === 'bia' && mexeu ? 'apontar' : 'falar') : 'ouvir'; atividade[id] = quem === id ? 'fala ao time' : quem === 'aplauso' ? 'comemora a entrega' : fase.nome === 'Daily' ? 'participa da daily' : 'acompanha a reunião';
      }
      api.legenda = `Sprint ${sit.numero}: ${orador && fase.id === 'daily' ? `daily, ${NOMES[quem]} fala com o time` : fase.texto}`;
      const d = sit.tarefas.map((x) => `${x.coluna}${x.desde < 1 ? x.desde.toFixed(2) : ''}`).join(); if (d !== desenho) { desenho = d; desenharQuadro(); }
      const feitas = sit.tarefas.filter((x) => x.coluna === 4).length, modo = fase.id === 'apresentacao' && rel > 0 ? (quem === 'cliente' || quem === 'aplauso' ? quem : 'demo') : 'sprint', k = `${modo}${feitas}${sit.indice}${sit.numero}`; if (k !== telaTv) { telaTv = k; desenharTv(modo, feitas); }
      const c = `${api.legenda}|${Object.values(atividade).join('|')}|${sit.tarefas.map((x) => x.coluna).join('')}`; if (c !== chave) { chave = c; onChange?.(); }
    },
    redesenhar() { desenho = telaTv = ''; },
  };
  return api;
}
