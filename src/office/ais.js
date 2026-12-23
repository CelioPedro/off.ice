import * as THREE from 'three';
import { C, canvasTexture } from './materials.js';

// Time de IA: um robô por setor. O Nix (design) segue a história em story.js; estes quatro têm um ciclo próprio.
// trabalho e pedido: lugares [x, z] no andar; dono: quem aprova, pelo id em team.js
// fases: o que aparece no cartão enquanto trabalha, pede aprovação e é liberado
export const AIS = [
  {
    id: 'bip', nome: 'Bip', dono: 'caio', topo: 'balao', cor: '#f5dfa6', brilho: '#d9a640', tela: 'recados', corpo: [0.6, 0.48, 0.5], trabalho: [1.7, 8.75], pedido: [-1.32, 8.6], inicio: 0,
    fases: ['Bip organiza os recados por assunto', 'Bip leva um resumo para Caio conferir', 'Caio aprovou o resumo', 'Bip está livre para o próximo recado'],
  },
  {
    id: 'lume', nome: 'Lume', dono: 'dora', topo: 'lampada', cor: '#e2d2f2', brilho: '#a884d6', tela: 'pesquisa', corpo: [0.52, 0.6, 0.48], trabalho: [6.65, 8.5], pedido: [4.52, 8.6], inicio: 6,
    fases: ['Lume cruza dados da pesquisa', 'Lume mostra um achado para Dora', 'Dora aprovou o achado', 'Lume está livre para a próxima pesquisa'],
  },
  {
    id: 'zip', nome: 'Zip', dono: 'teo', topo: 'engrenagem', cor: '#c9e6cf', brilho: '#5fae7c', tela: 'testes', corpo: [0.56, 0.52, 0.52], trabalho: [13.55, 2.45], pedido: [13.5, 0.75], inicio: 12,
    fases: ['Zip testa as páginas do site', 'Zip pede a revisão de Téo', 'Téo aprovou a correção', 'Zip está livre para o próximo teste'],
  },
  {
    id: 'eco', nome: 'Eco', dono: 'maya', topo: 'sinal', cor: '#f6cdd4', brilho: '#d9607a', tela: 'alcance', corpo: [0.58, 0.5, 0.5], trabalho: [8.75, 5.95], pedido: [9.4, 6.5], inicio: 18,
    fases: ['Eco acompanha as publicações', 'Eco sugere um ajuste para Maya', 'Maya aprovou o ajuste', 'Eco está livre para a próxima campanha'],
  },
];

const FUNDO = '#15201f';
/** O que cada robô mostra enquanto trabalha; p vai de 0 a 1. */
const TELAS = {
  recados(g, cor, p) { // recados caindo em três caixas
    for (let k = 0; k < 3; k++) { g.strokeStyle = '#4d625e'; g.lineWidth = 5; g.strokeRect(24 + k * 98, 150, 78, 46); }
    const n = p * 9; for (let i = 0; i < Math.min(9, Math.ceil(n)); i++) { const f = Math.min(1, n - i), k = (i * 2) % 3, y = 24 + f * (136 - Math.floor(i / 3) * 10); g.fillStyle = [C.mostarda, C.framboesa, C.gelo][k]; g.beginPath(); g.roundRect(34 + k * 98, y, 58, 26, 8); g.fill(); g.fillStyle = FUNDO; g.fillRect(43 + k * 98, y + 10, 36, 5); }
  },
  pesquisa(g, cor, p) { // pontos que vão se ligando
    const q = Array.from({ length: 11 }, (_, i) => [36 + (i * 83) % 250, 32 + (i * 59) % 158]); g.lineWidth = 4; g.strokeStyle = cor;
    for (let i = 1; i <= p * 10; i++) { const [a, b] = [q[i - 1], q[i]]; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    q.forEach(([x, y], i) => { g.fillStyle = i <= p * 10 ? [C.mostarda, C.gelo, C.framboesa][i % 3] : '#4d625e'; g.beginPath(); g.arc(x, y, i % 4 ? 9 : 15, 0, 7); g.fill(); });
  },
  testes(g, cor, p) { // lista conferida item a item
    for (let i = 0; i < 5; i++) { const y = 34 + i * 38, ok = p * 5 > i + 0.8; g.fillStyle = '#4d625e'; g.fillRect(76, y - 6, 200 - (i * 47) % 90, 12); g.strokeStyle = ok ? '#4fd88b' : '#4d625e'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); if (ok) { g.moveTo(30, y); g.lineTo(40, y + 9); g.lineTo(56, y - 11); } else g.arc(43, y, 11, 0, 7); g.stroke(); }
  },
  variacoes(g, cor, p) { // três arranjos sendo montados (o Nix, no modo de operação)
    for (let k = 0; k < 3; k++) { const x = 22 + k * 96, f = Math.min(1, Math.max(0, p * 3.4 - k)); g.strokeStyle = '#4d625e'; g.lineWidth = 4; g.strokeRect(x, 30, 84, 160); if (!f) continue; g.fillStyle = cor; g.fillRect(x + 10, 42 + (k === 1 ? 70 : 0), 64, 66 * f); g.fillStyle = '#c9ccd0'; for (let i = 0; i < 3; i++) if (f > (i + 1) / 4) g.fillRect(x + 10, (k === 1 ? 44 : 122) + i * 20, [64, 50, 34][i], 9); }
  },
  alcance(g, cor, p) { // colunas subindo e uma linha de tendência
    const b = [0.3, 0.45, 0.38, 0.6, 0.72, 0.9]; b.forEach((h, i) => { const f = Math.min(1, Math.max(0, p * 7 - i)); g.fillStyle = i === 5 ? C.framboesa : '#8fc4a5'; g.fillRect(28 + i * 46, 200 - h * 150 * f, 30, h * 150 * f); });
    g.strokeStyle = C.mostarda; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); b.forEach((h, i) => { if (i <= p * 5) g.lineTo(43 + i * 46, 172 - h * 145); }); g.stroke();
  },
};

/** Painel luminoso que o robô usa para trabalhar e depois leva até a pessoa. */
export function createPanel(tela) {
  const map = canvasTexture(320, 220, () => {}), mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.44), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.95, side: THREE.DoubleSide, toneMapped: false }));
  let last = '';
  return { mesh, draw(p, cor) {
    const k = `${Math.round(p * 40)}${cor}`; if (k === last) return; last = k; const { ctx: g } = map.userData;
    g.clearRect(0, 0, 320, 220); g.fillStyle = FUNDO; g.strokeStyle = cor; g.lineWidth = 7; g.beginPath(); g.roundRect(4, 4, 312, 212, 20); g.fill(); g.stroke(); TELAS[tela](g, cor, p); map.needsUpdate = true;
  } };
}

const { smoothstep: ease, lerp } = THREE.MathUtils, CICLO = 27;
const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t; // gira pelo lado mais curto

/** Liga um robô ao seu ciclo: trabalha, vai até a pessoa, recebe o aval e volta. Tudo é função do tempo. */
export function createDuty(look, robot, dono, STATUS) {
  const [hx, hz] = look.trabalho, [ax, az] = look.pedido, panel = createPanel(look.tela), { x, z } = dono.look.posto; robot.root.add(panel.mesh);
  const casa = 0.7, rumo = Math.atan2(x - ax, z - az), volta = Math.atan2(hx - ax, hz - az), R = robot.root.position; R.set(hx, 1.12, hz);
  // diante da pessoa, vira um pouco para a câmera, para o rosto aparecer
  const frente = turn(rumo, Math.PI / 4, 0.55);
  let relogio = look.inicio;
  return {
    look, robot, texto: look.fases[0],
    /** gesto que a pessoa faz neste momento, ou null quando ela segue a própria rotina */
    gesto: null,
    update(time, dt) {
      // se a pessoa saiu da mesa, o robô segue trabalhando até ela voltar
      const antes = relogio % CICLO; if (!(antes > 8.8 && antes < 9.4 && !dono.sentado)) relogio += dt;
      const t = relogio % CICLO, ida = ease(t, 10, 11.6), vinda = ease(t, 18.4, 20), k = ida - vinda, px = R.x, pz = R.z;
      R.x = lerp(hx, ax, k); R.z = lerp(hz, az, k);
      const fase = t < 10 ? 0 : t < 15.4 ? 1 : t < 20 ? 2 : 3;
      this.texto = look.fases[fase]; robot.status = ['trabalhando', 'aguardando', 'livre', 'livre'][fase];
      this.gesto = t > 10.9 && t < 15.4 ? (t < 13 ? 'ouvir' : 'conferir') : t >= 15.4 && t < 17.8 ? 'elogiar' : null;
      let yaw = casa; if (t > 9.6 && t < 18) yaw = t < 11.2 ? turn(casa, volta + Math.PI, ease(t, 9.6, 10.4)) : turn(volta + Math.PI, frente, ease(t, 11.2, 11.9)); else if (t >= 18) yaw = t < 19.6 ? turn(frente, volta, ease(t, 18, 18.6)) : turn(volta, casa, ease(t, 19.6, 20.3));
      robot.yaw = yaw; robot.spin = ease(t, 15.6, 16.7) * Math.PI * 2 % (Math.PI * 2); robot.reach = fase === 0 ? 1 : 0; robot.carrying = t > 10 && t < 17.6;
      robot.speed = dt ? Math.min(1, Math.hypot(R.x - px, R.z - pz) / dt / 2) : 0;
      // painel: aberto ao lado durante o trabalho, menor e nas mãos quando vai ser mostrado
      const m = panel.mesh, levar = ease(t, 9.5, 10.2), some = 1 - ease(t, 17.2, 17.7) + ease(t, 25.8, 26.6);
      m.position.set(lerp(0.72, 0, levar), lerp(0.2, -0.1, levar), lerp(0.12, 0.47, levar)); m.rotation.set(lerp(0, -0.18, levar), lerp(-0.3, 0, levar), 0);
      if (t > 25) { m.position.set(0.72, 0.2, 0.12); m.rotation.set(0, -0.3, 0); }
      m.scale.setScalar(Math.max(0.001, some * lerp(1, 0.66, t > 25 ? 0 : levar))); m.visible = some > 0.01;
      panel.draw(t > 25 ? 0 : Math.min(1, t / 9.2), STATUS[robot.status]);
      robot.update(time + look.inicio, dt);
    },
  };
}
