import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SETORES } from './setores.js';
import { C, mat, canvasTexture, concreteTexture, drawLayout, rng } from './materials.js';
import { movel, piso, comSombra } from './moveis.js';

export const box = (w, h, d, r = 0.03) => r === 0 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (a, b, h, s = 28) => new THREE.CylinderGeometry(a, b, h, s);
export const ball = (r, s = 24) => new THREE.SphereGeometry(r, s, Math.round(s * 0.7));

export function add(parent, geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const group = (parent, x = 0, y = 0, z = 0, ry = 0) => {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g;
};

export const PISO_OBRA = -3.62;
export const ROOM = { x0: -4, x1: 17.4, z0: -3.5, z1: 15.6, h: 3.5 };
// base neutra: o que tem cor é a identidade de cada setor
const GRAFITE = '#34373a', BRANCO = '#f3f1ec', PAREDE = '#efede8', CINZA = '#cfccc6', CONCRETO = '#8f8c86', PRETO = '#26292b';
export const corDoSetor = (x, z) => SETORES.find(({ area: [a, b, c, d] }) => x >= a && x <= b && z >= c && z <= d)?.cor;
export const BOARD = { x: 1.75, y: 1.62, z: -3.42, slots: [0.8, 1.75, 2.7] };

function shell(s) {
  const { x0, x1, z0, z1, h: H } = ROOM, T = 0.2, W = x1 - x0, D = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  add(s, box(W + T, 0.3, D + T, 0.02), mat('#c4bfb6', 0.9), mx - T / 2, -0.16, mz - T / 2);
  const concreto = concreteTexture(); concreto.wrapS = concreto.wrapT = THREE.RepeatWrapping; concreto.repeat.set(W / 4, D / 4);
  const floor = add(s, new THREE.PlaneGeometry(W, D), comSombra(new THREE.MeshStandardMaterial({ map: concreto, color: '#dcd8d0', roughness: 0.45 }), ROOM), mx, 0.001, mz, -Math.PI / 2);
  floor.castShadow = false;

  // parede do quadro (clara)
  add(s, box(W + T, H, T, 0.02), mat(PAREDE, 0.95), mx - T / 2, H / 2, z0 - T / 2);
  // parede das janelas (cinza claro): trechos cheios entre os vãos
  const w = mat(CINZA, 0.92), y0 = 1.05, y1 = 2.85, vaos = [[-2.35, 0.75], [7.1, 10.2]], px = x0 - T / 2;
  [z0, ...vaos.flat(), z1].forEach((z, i, l) => { if (i % 2) return; const ate = l[i + 1]; add(s, box(T, H, ate - z, 0), w, px, H / 2, (z + ate) / 2); });
  // rodapés
  add(s, box(W, 0.08, 0.03, 0.005), mat(BRANCO), mx, 0.04, z0 + 0.015);
  add(s, box(0.03, 0.08, D, 0.005), mat('#bdb9b2'), x0 + 0.015, 0.04, mz);
  // vista da janela
  const view = canvasTexture(768, 448, (g, W, HH) => {
    const sky = g.createLinearGradient(0, 0, 0, HH);
    sky.addColorStop(0, '#8fc7d6'); sky.addColorStop(1, '#fbe3b5');
    g.fillStyle = sky; g.fillRect(0, 0, W, HH);
    const r = rng(5);
    for (const [c, base] of [['#a9c3b8', 0.45], ['#6f9a92', 0.25]]) {
      g.fillStyle = c;
      for (let x = 0; x < W;) { const bw = 45 + r() * 60, bh = HH * (base + r() * 0.22); g.fillRect(x, HH - bh, bw - 4, bh); x += bw; }
    }
  });
  const wood = mat(PRETO, 0.4), cy = (y0 + y1) / 2; // esquadria fina e escura
  for (const [a, b] of vaos) {
    const cz = (a + b) / 2; add(s, box(T, y0, b - a, 0), w, px, y0 / 2, cz); add(s, box(T, H - y1, b - a, 0), w, px, (H + y1) / 2, cz);
    for (const z of [a, cz, b]) add(s, box(0.22, y1 - y0, 0.035, 0.008), wood, px + 0.02, cy, z);
    for (const y of [y0, y1]) add(s, box(0.22, 0.035, b - a, 0.008), wood, px + 0.02, y, cz);
    add(s, box(0.36, 0.04, b - a + 0.1, 0.01), mat(BRANCO, 0.6), px + 0.13, y0 - 0.02, cz);
    const v = add(s, new THREE.PlaneGeometry(b - a, y1 - y0), new THREE.MeshBasicMaterial({ map: view, toneMapped: false }), px - 0.09, cy, cz, 0, Math.PI / 2); v.castShadow = v.receiveShadow = false;
  }
}

// Letreiro de tubo curvado, desenhado letra a letra (nome provisório: off.ice)
export const CROMO = new THREE.MeshStandardMaterial({ color: '#f1f2f4', metalness: 1, roughness: 0.14, envMapIntensity: 2.6 });
/** logotipo off.ice em tubo curvado; na entrada, cromado */
export function sign(s, px, py, pz, giro = 0, escala = 0.92, m = CROMO, ponto = CROMO) {
  const g = group(s, px, py, pz, giro);
  const R = 0.25, t = 0.062;
  const V = (x, y) => new THREE.Vector3(x, y, 0);
  const arc = (cx, cy, r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return V(cx + Math.cos(a) * r, cy + Math.sin(a) * r); });
  const tube = (pts) => {
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, t, 12), m);
    for (const p of [pts[0], pts.at(-1)]) add(g, ball(t, 14), m, p.x, p.y, 0);
  };
  let x = R;
  add(g, new THREE.TorusGeometry(R, t, 12, 40), m, x, R); x += R + 0.28;
  for (let i = 0; i < 2; i++) {
    tube([V(x, 0), V(x, 0.2), V(x, 0.5), ...arc(x + 0.14, 0.6, 0.14, Math.PI, Math.PI * 0.35, 10)]);
    tube([V(x - 0.1, 0.42), V(x + 0.05, 0.42), V(x + 0.2, 0.42)]);
    x += 0.4;
  }
  add(g, ball(0.085), ponto, x + 0.02, 0.02); x += 0.27;
  tube([V(x, 0), V(x, 0.25), V(x, 0.48)]);
  add(g, ball(0.075), m, x, 0.7); x += 0.22 + R;
  tube(arc(x, R, R, Math.PI * 0.28, Math.PI * 1.72)); x += R * 2 + 0.17;
  tube(arc(x, R, R, 0, Math.PI * 1.72)); tube([V(x - R, R), V(x, R), V(x + R, R)]);
  g.scale.setScalar(escala); return g;
}

export const DESK_Y = 0.76;

/** Monitor de frente para a pessoa (que olha para +z). Pelas costas, a tampa leva uma faixa de cor. */
function monitor(g, x, z, { tela, giro = 0, alto = 0, w = 0.68, cor = '#4a4d50' } = {}) {
  const m = movel(g, w < 0.65 ? 'monitor_p' : alto ? 'monitor_alto' : 'monitor', x, DESK_Y, z, Math.PI + giro, { a: cor }), h = w * 0.6;
  const screen = add(m, new THREE.PlaneGeometry(w - 0.022, h - 0.03), new THREE.MeshBasicMaterial({ map: tela ? canvasTexture(640, 390, TELAS[tela]) : null, toneMapped: false }), 0, 0.14 + alto + h / 2 + 0.004, 0.0128); screen.castShadow = false;
  return { screen };
}
function desk(s) {
  const g = group(s, -1.75, 0, 0.3); movel(g, 'mesa_c250'); movel(g, 'gaveteiro', -0.8, 0, 0.05, 0, { a: '#e9e5dd' });
  // monitor atrás da mesa digitalizadora, de frente para quem desenha
  const { screen } = monitor(g, 0.08, 0.36, { alto: 0.16 });
  const tab = group(g, 0.08, DESK_Y, -0.1), leg = mat(C.tinta, 0.5); add(tab, box(0.66, 0.02, 0.42, 0.009), leg, 0, 0.035, 0, 0.1); add(tab, box(0.5, 0.03, 0.03, 0.008), leg, 0, 0.022, 0.17);
  const tablet = add(tab, new THREE.PlaneGeometry(0.58, 0.35), new THREE.MeshBasicMaterial({ toneMapped: false }), 0, 0.048, 0, 0.1 - Math.PI / 2); tablet.rotation.z = Math.PI; tablet.castShadow = false;
  movel(g, 'luminaria', -1.08, DESK_Y, 0.3, Math.PI - 0.5, { a: C.mostarda }); movel(g, 'porta_canetas', -0.5, DESK_Y, 0.24, 0, { a: C.framboesa }); movel(g, 'caneca', -0.62, DESK_Y, 0.02, 0.6, { a: BRANCO });
  [C.framboesa, C.barro, C.mostarda, C.folha, C.petroleo].forEach((c, i) => { const p = group(g, 0.72, DESK_Y + 0.004 + i * 0.004, 0.4, -0.5 + i * 0.28); add(p, box(0.06, 0.003, 0.26, 0), mat(c), 0, 0, -0.12); }); // leque de cores
  return { screen, tablet };
}

export function chair(s, x = 0, z = 0, cor = C.framboesa, giro = 0, modelo = 'cadeira') { return movel(s, modelo, x, 0, z, giro, { a: cor }); }

function shelf(s) {
  const g = movel(s, 'estante_corpo', -3.79, 0, 2.15, Math.PI / 2);
  // quadrinhos com peças de projeto
  [[0.74, 0.28, 0], [0.74, -0.42, 2], [1.37, 0.12, 1], [1.37, 0.62, 2]].forEach(([y, x, n]) => { const q = group(g, x, y + 0.235, 0.05); q.rotation.x = -0.12; add(q, box(0.36, 0.46, 0.018, 0.004), mat(PRETO, 0.5)); add(q, new THREE.PlaneGeometry(0.31, 0.41), new THREE.MeshStandardMaterial({ map: canvasTexture(256, 340, (c, W, H) => drawLayout(c, W, H, n)), roughness: 0.8 }), 0, 0, 0.0095).castShadow = false; });
  movel(g, 'pendente_folha', 0.55, 2.48, 0, 0, { a: C.creme }); movel(g, 'caixas', -0.5, 2.48, 0, 0.2, { a: C.framboesa });
}

function board(s) {
  const { x, y, z } = BOARD;
  add(s, box(3.1, 1.16, 0.06, 0.02), mat(C.carvalho, 0.6), x, y, z - 0.04);
  add(s, box(2.98, 1.04, 0.02, 0.01), mat('#d8b483', 1), x, y, z);
  for (const sx of BOARD.slots) add(s, box(0.62, 0.8, 0.006, 0.002), mat('#caa370', 1), sx, y, z + 0.012);
  add(s, box(3.1, 0.04, 0.16, 0.015), mat(C.carvalho, 0.6), x, y - 0.6, z + 0.05);
  [C.framboesa, C.mostarda, C.petroleo, C.tinta].forEach((c, i) => add(s, cyl(0.014, 0.014, 0.16, 8), mat(c), x - 1.3 + i * 0.2, y - 0.565, z + 0.08, 0, 0, Math.PI / 2));
}

function flatFile(s) {
  const g = movel(s, 'mapoteca', -1.55, 0, -3.06, 0, { a: C.petroleo });
  // cartaz emoldurado acima
  add(g, box(0.78, 1.0, 0.04, 0.01), mat(C.tinta), -0.1, 1.95, -0.39);
  const art = canvasTexture(384, 512, (c, W, H) => {
    c.fillStyle = C.mostarda; c.fillRect(0, 0, W, H);
    c.fillStyle = C.petroleo; c.beginPath(); c.ellipse(W * 0.5, H * 0.62, W * 0.34, H * 0.24, 0, 0, 7); c.fill();
    c.fillStyle = C.creme; c.beginPath(); c.arc(W * 0.5, H * 0.33, W * 0.2, 0, 7); c.fill();
    c.strokeStyle = C.framboesa; c.lineWidth = 18; c.beginPath(); c.moveTo(W * 0.12, H * 0.88); c.quadraticCurveTo(W * 0.5, H * 0.4, W * 0.9, H * 0.82); c.stroke();
  });
  add(g, new THREE.PlaneGeometry(0.7, 0.92), new THREE.MeshStandardMaterial({ map: art, roughness: 0.8 }), -0.1, 1.95, -0.366);
}

function lounge(s) {
  const rug = canvasTexture(1024, 1024, (g, W) => {
    const c = W / 2; [['#8e8a84', 1], ['#d6d2cb', 0.95], ['#c9c4bc', 0.7], ['#d6d2cb', 0.66]].forEach(([col, r]) => { g.fillStyle = col; g.beginPath(); g.arc(c, c, c * r, 0, 7); g.fill(); });
    g.globalAlpha = 0.06; for (let i = 0; i < W; i += 6) { g.fillStyle = '#000'; g.fillRect(0, i, W, 2); }
  });
  const m = comSombra(new THREE.MeshStandardMaterial({ map: rug, roughness: 1 }), ROOM);
  add(s, cyl(1.35, 1.35, 0.025, 64), [mat('#8e8a84', 1), m, m], 1.95, 0.013, 1.55);
  // mesinha com telefone
  const t = movel(s, 'mesa_centro', 2.45, 0, 1.2); movel(t, 'revistas', -0.17, 0.542, 0.12, 0.5);
  const p = group(t, 0.12, 0.543, -0.06, 0.7), red = mat(C.mostarda, 0.35);
  const body = add(p, cyl(0.1, 0.19, 0.15, 4), red, 0, 0.075, 0, 0, Math.PI / 4); body.scale.set(1.15, 1, 0.95);
  add(p, cyl(0.08, 0.08, 0.02, 24), mat(C.creme), 0, 0.09, 0.115, 1.0);
  add(p, cyl(0.035, 0.035, 0.03, 16), mat(C.tinta), 0, 0.095, 0.122, 1.0);
  const hs = group(p, 0, 0.2, -0.01);
  add(hs, new THREE.CapsuleGeometry(0.028, 0.26, 6, 12), red, 0, 0.02, 0, 0, 0, Math.PI / 2);
  for (const x of [-0.16, 0.16]) add(hs, cyl(0.045, 0.055, 0.06, 18), red, x, -0.005, 0);
  // pufe com gato dormindo
  const pf = movel(s, 'pufe', 1.15, 0, 2.05, 0, { a: '#57534e' });
  const cat = group(pf, 0, 0.37, 0, 0.6), fur = mat('#e39a4b', 1), lt = mat(C.creme, 1);
  const b = add(cat, ball(0.21), fur, 0, 0.06, 0); b.scale.set(1.2, 0.62, 0.95);
  const h = add(cat, ball(0.115), fur, 0.17, 0.09, 0.12); h.scale.y = 0.88;
  add(cat, ball(0.05, 12), lt, 0.215, 0.065, 0.2);
  for (const e of [-0.055, 0.06]) add(cat, new THREE.ConeGeometry(0.038, 0.075, 4), fur, 0.17 + e, 0.19, 0.11 - e * 0.5);
  const tail = new THREE.CatmullRomCurve3([[-0.22, 0.03, 0.02], [-0.18, 0.02, 0.2], [0, 0.02, 0.26], [0.1, 0.03, 0.25]].map((q) => new THREE.Vector3(...q)));
  add(cat, new THREE.TubeGeometry(tail, 20, 0.035, 10), fur); add(cat, ball(0.035, 10), lt, 0.1, 0.03, 0.25);
  return { cat };
}

/** Plotter de grande formato, com um cartaz saindo. */
function plotter(s) {
  const g = movel(s, 'plotter', 3.05, 0, -0.85, Math.PI / 2);
  const art = canvasTexture(600, 400, (c, W, H) => { c.save(); c.translate(0, H); c.rotate(-Math.PI / 2); drawLayout(c, H, W, 1); c.restore(); });
  const pts = [[0.80, 0.19], [0.74, 0.24], [0.6, 0.27], [0.42, 0.27], [0.32, 0.33], [0.3, 0.42]], geo = new THREE.PlaneGeometry(1.05, 1, 1, pts.length - 1), a = geo.attributes.position;
  pts.forEach(([y, z], i) => { for (const k of [0, 1]) a.setXYZ(i * 2 + k, k ? 0.5 : -0.65, y, z); }); geo.computeVertexNormals();
  add(g, geo, new THREE.MeshStandardMaterial({ map: art, roughness: 0.85, side: THREE.DoubleSide }));
}

// ---------- postos de trabalho da equipe ----------
const TELAS = {
  atendimento(g, W, H) { // conversa com cliente
    g.fillStyle = '#fbf4e6'; g.fillRect(0, 0, W, H); g.fillStyle = C.petroleo; g.fillRect(0, 0, 170, H);
    for (let i = 0; i < 5; i++) { g.fillStyle = i === 1 ? C.mostarda : '#6f9a92'; g.beginPath(); g.arc(38, 46 + i * 70, 18, 0, 7); g.fill(); g.fillRect(68, 38 + i * 70, 76, 14); }
    [[200, 30, 260, 58, 0], [330, 108, 280, 74, 1], [200, 202, 210, 46, 0], [300, 268, 310, 84, 1]].forEach(([x, y, w, h, eu]) => { g.fillStyle = eu ? '#a9d3c5' : '#e8dcc4'; g.beginPath(); g.roundRect(x, y, w, h, 16); g.fill(); g.fillStyle = '#22302f55'; for (let k = 0; k < Math.floor(h / 24); k++) g.fillRect(x + 18, y + 16 + k * 22, w - 40 - k * 50, 9); });
  },
  estrategia(g, W, H) { // painel de planejamento
    g.fillStyle = '#26302f'; g.fillRect(0, 0, W, H); const b = [0.35, 0.5, 0.42, 0.66, 0.6, 0.86];
    b.forEach((v, i) => { g.fillStyle = i === 5 ? C.mostarda : '#5f8f87'; g.fillRect(40 + i * 62, 330 - v * 240, 40, v * 240); });
    g.strokeStyle = C.framboesa; g.lineWidth = 8; g.lineJoin = 'round'; g.beginPath(); b.forEach((v, i) => g.lineTo(60 + i * 62, 290 - v * 250)); g.stroke();
    g.fillStyle = '#334140'; g.fillRect(440, 40, 170, 130); g.fillRect(440, 190, 170, 140); g.beginPath(); g.fillStyle = C.gelo; g.moveTo(525, 260); g.arc(525, 260, 52, 0, 4.2); g.fill(); g.beginPath(); g.fillStyle = C.framboesa; g.moveTo(525, 260); g.arc(525, 260, 52, 4.2, 6.283); g.fill();
    for (let i = 0; i < 4; i++) { g.fillStyle = '#8aa39f'; g.fillRect(458, 60 + i * 26, 130 - i * 22, 10); }
  },
  desenvolvimento(g, W, H) { // editor de código
    g.fillStyle = '#1b2526'; g.fillRect(0, 0, W, H); g.fillStyle = '#263436'; g.fillRect(0, 0, 130, H); const r = rng(9), cor = [C.mostarda, '#8fd0c4', '#e07f93', '#d9f1f7', '#7f9693'];
    for (let i = 0; i < 12; i++) g.fillStyle = '#5d6f6c', g.fillRect(18 + (i % 3) * 12, 26 + i * 28, 60 + r() * 25, 9);
    for (let i = 0; i < 13; i++) { let x = 156 + [0, 1, 2, 2, 1, 1, 2, 3, 3, 2, 1, 0, 0][i] * 28; for (let k = 0; k < 2 + r() * 3; k++) { const w = 30 + r() * 90; if (x + w > W - 20) break; g.fillStyle = cor[Math.floor(r() * 5)]; g.fillRect(x, 24 + i * 27, w, 11); x += w + 12; } }
  },
  social(g, W, H) { // grade de publicações
    g.fillStyle = '#fbf4e6'; g.fillRect(0, 0, W, H); g.fillStyle = C.framboesa; g.beginPath(); g.arc(76, 70, 38, 0, 7); g.fill(); g.fillStyle = '#22302f66'; g.fillRect(136, 44, 190, 16); g.fillRect(136, 74, 120, 12);
    for (let i = 0; i < 8; i++) { g.save(); g.translate(40 + (i % 4) * 145, 130 + Math.floor(i / 4) * 130); g.beginPath(); g.rect(0, 0, 130, 115); g.clip(); drawLayout(g, 130, 173, (i * 2 + (i > 3 ? 1 : 0)) % 3); g.restore(); }
  },
};

/** Mesa, cadeira, monitor à frente, teclado e mouse. A origem é a pessoa sentada, olhando para +z; a direita dela é -x. */
function station(s, { x, z, giro, lado }, { tela, tampo = 'b', telas = 1, teclado = true, larg = 2, bancada = false, cor = GRAFITE, apoio = '#3a3d40', gaveta = '#e9e5dd' }) {
  const g = group(s, x, 0, z, giro), m = -lado, zc = 0.9; chair(g, 0, -0.02, cor);
  if (!bancada) movel(g, `mesa_${tampo}${Math.round(larg * 100)}`, 0, 0, zc);
  movel(g, 'gaveteiro', m * (larg / 2 - 0.36), 0, zc + 0.02, 0, { a: gaveta });
  if (telas === 2) { monitor(g, -0.34, 1.17, { tela, giro: -0.25, w: 0.62 }); monitor(g, 0.34, 1.17, { tela, giro: 0.25, w: 0.62 }); } else if (telas) monitor(g, 0, 1.17, { tela });
  if (teclado) movel(g, 'teclado', 0, DESK_Y, 0.64, 0, { a: apoio });
  /** põe um objeto sobre a mesa */
  const poe = (nome, px, pz, gi = 0, cores) => movel(g, nome, px, DESK_Y, pz, gi, cores);
  return { g, m, poe };
}

// ---------- pisos ----------
const panos = new Map(), pano = (cor) => { if (!panos.has(cor)) { const m = comSombra(new THREE.MeshStandardMaterial({ color: cor, roughness: 1 }), ROOM); m.userData.chao = true; panos.set(cor, m); } return panos.get(cor); };
/** tapete com barra um pouco mais escura */
const TAPETE = (s, x, z, w, d, cor) => { add(s, box(w, 0.014, d, 0.006), pano(cor), x, 0.009, z).castShadow = false; add(s, box(w - 0.16, 0.002, d - 0.16, 0), pano(`#${new THREE.Color(cor).multiplyScalar(0.88).getHexString()}`), x, 0.0165, z).castShadow = false; };
const COR_TAPETE = '#8b8781'; // tapete da reunião e dos setores do meio
function pisos(s) {
  const p = (tipo, area, cor) => piso(s, tipo, area, cor, ROOM);
  // três faixas: em cima, o carpete escuro do estúdio; no meio, a madeira com tapete da reunião; embaixo, um piso por espaço
  const ESCURO = '#55585e', MADEIRA = '#bfa58c';
  p('carpete', [-4, 3.75, -3.5, 3.25], ESCURO); p('carpete', [3.75, 14.2, -3.5, 3.25], ESCURO); p('carpete', [14.2, 17.4, -3.5, 3.25], ESCURO);
  for (const [a, b] of [[-4, 3.15], [3.15, 8.15], [8.15, 13.15], [13.15, 16]]) p('tabua', [a, b, 5.2, 11.2], MADEIRA);
  for (const [x, z, w, d] of [[-1.1, 8.55, 2.9, 4.8], [2.02, 6.75, 2.1, 2.3], [5.75, 8.5, 4.2, 4.8], [10.75, 8.45, 3.1, 4.9], [14.58, 8.4, 2.15, 5.0]]) TAPETE(s, x, z, w, d, COR_TAPETE);
  p('pedra', [-4, 3.3, 12.7, 15.6], '#ffffff'); p('tabua', [3.3, 8.6, 12.7, 15.6], MADEIRA); p('porcelanato', [8.6, 13.15, 12.7, 15.6], '#f4efe6'); p('carpete', [13.15, 17.4, 12.7, 15.6], ESCURO);
  // soleiras escuras entre um piso e outro
  for (const [x0, z0, x1, z1] of [[-4, 3.25, 17.4, 3.25], [-4, 5.2, 16, 5.2], [-4, 11.2, 16, 11.2], [-4, 12.7, 17.4, 12.7], [16, 5.2, 16, 11.2]]) add(s, x1 > x0 ? box(x1 - x0, 0.004, 0.03, 0) : box(0.03, 0.004, z1 - z0, 0), mat(PRETO, 0.5), (x0 + x1) / 2, 0.005, (z0 + z1) / 2).castShadow = false;
}

function setores(s, posto) {
  // comercial: mesas de carvalho e um canto para receber o cliente
  { const { m, poe } = station(s, posto('caio'), { tela: 'atendimento', tampo: 'c', apoio: '#5a4a40' }); poe('caneca', 0.5, 0.82, 0.4, { a: C.framboesa }); poe('flores', m * 0.78, 1.12, 0, { a: C.gelo }); poe('campainha', -m * 0.72, 1.12); poe('telefone_mesa', -m * 0.72, 0.8, 0.2); }
  { const { m, poe } = station(s, posto('vitor'), { tela: 'atendimento', tampo: 'c', apoio: '#5a4a40' }); poe('caneca', -0.62, 0.86, 1, { a: C.petroleo }); poe('papeis', m * 0.78, 1.05, 0.1, { a: C.mostarda }); poe('fone', 0.72, 1.12, 0.5, { a: GRAFITE }); }
  movel(s, 'sofa', 2.13, 0, 5.8, 0, { a: '#a9634a', b: '#efe3cf', c: C.mostarda }); movel(s, 'mesa_centro', 2.05, 0, 6.98); movel(s, 'revistas', 1.93, 0.542, 7.04, 0.4); movel(s, 'vasinho', 2.22, 0.542, 6.9, 0, { a: C.creme }); movel(s, 'pufe', 2.55, 0, 7.98, 0, { a: '#d8c8b0' }, 0.82);
  { const a = movel(s, 'aparador_g', -3.74, 0, 8.65, Math.PI / 2, { a: '#a9634a' }); movel(a, 'pendente_folha', -0.95, 0.72, 0, 0, { a: C.creme }); movel(a, 'pilha_livros', -0.35, 0.72, 0.02, 0.2); movel(a, 'luminaria', 0.9, 0.72, -0.05, 0.6, { a: PRETO }); [[0.1, 0], [0.36, 2]].forEach(([x, n]) => quadrinho(a, x, 0.72 + 0.15, -0.1, 0.2, 0.28, n)); }
  movel(s, 'bananeira', -3.4, 0, 5.8, 0.4);
  // estratégia: nogueira, livros, mesa redonda de trabalho e mural de notas
  { const { g, poe } = station(s, posto('dora'), { tampo: 'n', telas: 0, teclado: false }); const n = poe('notebook', 0.5, 0.84, 0.42), t = group(n, 0, 0.016, 0.125); t.rotation.x = 0.26; add(t, new THREE.PlaneGeometry(0.335, 0.212), new THREE.MeshBasicMaterial({ map: canvasTexture(640, 390, TELAS.estrategia), toneMapped: false }), 0, 0.128, -0.0022, 0, Math.PI).castShadow = false;
    poe('caderno_aberto', -0.04, 0.66, Math.PI); poe('pilha_livros', -0.66, 1.05, 0.2); poe('caneca', -0.4, 0.95, 0.3, { a: C.mostarda }); poe('luminaria', -0.82, 1.14, Math.PI - 0.6, { a: '#8a6fc4' });
    const mural = group(s, 4.7, -0.72, 9.28, -Math.PI / 2), z = 0, r = rng(31), cor = [C.mostarda, C.framboesa, C.gelo, '#8fc4a5', C.barro]; // pendurado na parede cheia do fundo do setor
    add(mural, box(0.05, 1.5, 2.3, 0.02), mat(PRETO, 0.6), -3.97, 1.85, z); add(mural, box(0.02, 1.42, 2.22, 0.01), mat(C.creme, 0.9), -3.945, 1.85, z);
    for (let a = 0; a < 5; a++) { add(mural, box(0.012, 0.05, 0.3, 0.004), mat(C.tinta), -3.932, 2.42, z - 0.86 + a * 0.43); for (let b = 0; b < 4 - (a * 2) % 3; b++) add(mural, box(0.012, 0.22, 0.24, 0.003), mat(cor[(a + b * 2) % 5], 0.95), -3.932, 2.19 - b * 0.28, z - 0.86 + a * 0.43 + (r() - 0.5) * 0.05, (r() - 0.5) * 0.16); } }
  { const { poe } = station(s, posto('sofia'), { tela: 'estrategia', tampo: 'n', telas: 2 }); poe('caneca', 0.7, 0.84, 0.2, { a: C.gelo }); poe('vasinho', -0.82, 1.12, 0, { a: C.creme }); poe('cadernos', 0.78, 1.08, 0.1, { a: '#5d5478', b: C.gelo }); }
  { const e = movel(s, 'estante_baixa', 3.42, 0, 6.6, Math.PI / 2); movel(e, 'pendente_folha', 0.8, 0.84, 0, 0, { a: '#8a7fa8' }); movel(e, 'caixas', -0.75, 0.84, 0, 0.3, { a: '#8a6fc4' }); quadrinho(e, 0.02, 0.84 + 0.17, -0.06, 0.24, 0.32, 1); }
  movel(s, 'mesa_trabalho', 7.15, 0, 9.95); movel(s, 'papeis', 7.05, 0.74, 10.05, 0.7, { a: '#8a6fc4' }); movel(s, 'caderno_aberto', 7.3, 0.74, 9.72, 0.5); movel(s, 'caneca', 7.5, 0.74, 10.1, 0, { a: C.framboesa }); chair(s, 6.28, 9.9, '#6d6484', Math.PI / 2); chair(s, 7.62, 9.08, '#6d6484', -0.5); movel(s, 'espada', 7.8, 0, 5.75, 0);
  // Téo: patinho de borracha e gabinete (a mesa já vem da bancada do Dev)
  { const p = posto('teo'), g = group(s, p.x, 0, p.z, p.giro), m = -p.lado, am = mat(C.mostarda, 0.35);
    add(g, ball(0.052, 18), am, 0.48, DESK_Y + 0.045, 0.74).scale.set(1.15, 0.85, 1); add(g, ball(0.035, 16), am, 0.48 + 0.022, DESK_Y + 0.108, 0.75); add(g, new THREE.ConeGeometry(0.013, 0.028, 10), mat(C.barro, 0.5), 0.48 + 0.06, DESK_Y + 0.103, 0.755, 0, 0, -Math.PI / 2);
    add(g, box(0.24, 0.5, 0.5, 0.03), mat(C.tinta, 0.4), -m * 0.66, 0.27, 0.98); for (let i = 0; i < 3; i++) add(g, cyl(0.07, 0.07, 0.01, 24), new THREE.MeshBasicMaterial({ color: ['#8f7bff', '#4fd8c8', '#ffb02e'][i] }), -m * 0.66, 0.12 + i * 0.16, 1.232, Math.PI / 2); }
  // marketing: aro de luz, microfone, nichos de produto e mesa de fotografia
  { const { m, poe } = station(s, posto('maya'), { tela: 'social', apoio: '#d9b46a' }); poe('caneca', 0.5, 0.78, 0.8, { a: C.mostarda }); poe('mic_braco', m * 0.86, 1.2, -0.5, { a: C.framboesa }); poe('caixas', 0.78, 1.12, 0.1, { a: C.mostarda }); }
  { const { m, poe } = station(s, posto('leo'), { tela: 'estrategia', telas: 2, apoio: '#d9b46a' }); poe('caneca', 0.68, 0.84, 0.1, { a: C.mostarda }); poe('vasinho', m * 0.84, 1.12, 0, { a: C.barro }); }
  movel(s, 'aro_luz', 8.72, 0, 7.25, 0.75); movel(s, 'nichos', 8.36, 0, 10.05, Math.PI / 2); movel(s, 'fundo_infinito', 8.66, 0, 8.4, Math.PI / 2); movel(s, 'espada', 12.75, 0, 10.8, 0.6);
}
/** porta-retrato com uma peça de projeto */
function quadrinho(g, x, y, z, w, h, n) { const q = group(g, x, y, z); q.rotation.x = -0.12; add(q, box(w, h, 0.016, 0.003), mat(PRETO, 0.5)); add(q, new THREE.PlaneGeometry(w - 0.03, h - 0.03), new THREE.MeshStandardMaterial({ map: canvasTexture(180, 240, (c, W, H) => drawLayout(c, W, H, n)), roughness: 0.8 }), 0, 0, 0.0085).castShadow = false; }

/** mureta baixa e branca com floreira: separa os setores sem riscar a cena */
const FUME = new THREE.MeshStandardMaterial({ color: '#1d2326', roughness: 0.12, metalness: 0.4, transparent: true, opacity: 0.3, depthWrite: false });
/** parede de vidro fumê com perfis pretos finos */
function mureta(s, x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), ao = x1 !== x0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, d = (w, h) => (ao ? new THREE.BoxGeometry(len, h, w) : new THREE.BoxGeometry(w, h, len)), H = 1.85;
  const v = add(s, d(0.014, H), FUME, cx, H / 2 + 0.03, cz); v.castShadow = v.receiveShadow = false;
  for (const [y, h] of [[0.03, 0.06], [H + 0.03, 0.03]]) add(s, d(0.05, h), mat(PRETO, 0.4), cx, y, cz);
  for (const e of [-0.5, 0.5]) add(s, new THREE.BoxGeometry(0.04, H + 0.06, 0.04), mat(PRETO, 0.4), cx + (ao ? e * len : 0), (H + 0.06) / 2, cz + (ao ? 0 : e * len));
}
/** trecho de parede branca opaca, na altura das divisórias de vidro, para pendurar quadros */
function paredeCheia(s, x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), ao = x1 !== x0, H = 1.91;
  add(s, ao ? box(len, H, 0.1, 0.02) : box(0.1, H, len, 0.02), mat(BRANCO, 0.8), (x0 + x1) / 2, H / 2, (z0 + z1) / 2);
}
function icone(s, tipo, x, z, cor) {
  const g = group(s, x, 2.95, z, Math.PI / 4), m = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.35, roughness: 0.4 }), r = 0.04, V = (a, b) => new THREE.Vector3(a, b, 0);
  const tubo = (pts, fechar = false) => { add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([a, b]) => V(a, b)), fechar, 'catmullrom', 0.2), pts.length * 8, r, 10, fechar), m); if (!fechar) for (const [a, b] of [pts[0], pts.at(-1)]) add(g, ball(r, 10), m, a, b, 0); };
  const arco = (cx, cy, raio, a0, a1, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * raio, cy + Math.sin(a) * raio]; });
  if (tipo === 'bolha') { tubo([[-0.45, 0.32], [0.45, 0.32], [0.5, 0.27], [0.5, -0.17], [0.45, -0.22], [-0.1, -0.22], [-0.3, -0.42], [-0.28, -0.22], [-0.45, -0.22], [-0.5, -0.17], [-0.5, 0.27]], true); for (const a of [-0.22, 0, 0.22]) add(g, ball(0.055, 12), m, a, 0.05, 0); }
  if (tipo === 'alvo') { for (const raio of [0.42, 0.27, 0.12]) add(g, new THREE.TorusGeometry(raio, r, 10, 48), m); tubo([[0.62, 0.5], [0.06, 0.05]]); add(g, new THREE.ConeGeometry(0.06, 0.16, 12), m, 0.66, 0.53, 0, 0, 0, -0.9); }
  if (tipo === 'brilho') { tubo([[0, 0.48], [0.12, 0.12], [0.48, 0], [0.12, -0.12], [0, -0.48], [-0.12, -0.12], [-0.48, 0], [-0.12, 0.12]], true); g.add(new THREE.Group()); add(g, ball(0.06, 12), m, 0.48, 0.42, 0); add(g, ball(0.04, 12), m, 0.36, 0.58, 0); }
  if (tipo === 'megafone') { tubo([[-0.42, -0.12], [-0.42, 0.12], [0.22, 0.36], [0.22, -0.36]], true); tubo([[-0.3, -0.12], [-0.3, -0.36], [-0.16, -0.36], [-0.16, -0.18]]); for (const raio of [0.14, 0.28]) tubo(arco(0.3, 0, raio + 0.08, -0.7, 0.7, 10)); }
  if (tipo === 'engrenagem') { add(g, new THREE.TorusGeometry(0.3, r, 10, 40), m); add(g, new THREE.TorusGeometry(0.12, r, 10, 28), m); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; add(g, box(0.1, 0.12, 0.08, 0.02), m, Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0, 0, 0, a); } }
  if (tipo === 'xicara') { tubo([[-0.3, 0.12], [-0.3, -0.12], [-0.2, -0.28], [0.2, -0.28], [0.3, -0.12], [0.3, 0.12]]); tubo([[-0.38, 0.12], [0.38, 0.12]]); tubo(arco(0.34, -0.02, 0.1, -Math.PI / 2, Math.PI / 2, 10)); for (const a of [-0.12, 0.08]) tubo([[a, 0.22], [a + 0.06, 0.32], [a - 0.02, 0.42], [a + 0.04, 0.52]]); }
  for (const lado of [-0.3, 0.3]) add(g, cyl(0.008, 0.008, 0.9, 6), mat(PRETO), lado, 0.85, 0); // cabos até o teto
  g.scale.setScalar(0.72); g.traverse((o) => { o.castShadow = false; }); return g;
}
/** luminária pendente sobre mesas compartilhadas */
function pendente(s, x, z, cor = PRETO) { movel(s, 'pendente', x, 0, z, 0, { a: cor }).traverse((o) => { o.castShadow = false; }); }
/** Paredes de vidro entre os setores. */
function divisorias(s) {
  // fileira do fundo: laterais e frente
  mureta(s, 3.75, -3.4, 3.75, 1.5); mureta(s, 14.2, -0.55, 14.2, 3.2); mureta(s, 14.2, -3.45, 14.2, -3.15);
  mureta(s, -3.95, 3.25, -0.2, 3.25); mureta(s, 3.8, 3.25, 8.8, 3.25); mureta(s, 11.65, 3.25, 14.15, 3.25); mureta(s, 15.65, 3.25, 17.35, 3.25);
  // fileira do meio: fundo, laterais e frente com vão de porta
  mureta(s, -3.95, 5.2, -0.45, 5.2); paredeCheia(s, 3.2, 5.2, 6.2, 5.2); mureta(s, 8.2, 5.2, 11.0, 5.2); mureta(s, 13.2, 5.2, 15.4, 5.2);
  for (const x of [3.15, 8.15, 13.15]) mureta(s, x, 5.35, x, 11.05); mureta(s, 16.0, 5.35, 16.0, 11.05);
  mureta(s, -3.95, 11.2, 0.4, 11.2); mureta(s, 2.4, 11.2, 3.05, 11.2); mureta(s, 3.25, 11.2, 6.0, 11.2); mureta(s, 8.25, 11.2, 11.3, 11.2); mureta(s, 13.25, 11.2, 15.1, 11.2);
  // fileira da frente: só a copa e o estúdio separados por mureta; a reunião é de vidro
  mureta(s, 13.15, 12.75, 13.15, 15.45);
}

/** Entrada: piso de pedra escura, parede de concreto do chão ao teto, logotipo cromado com luz por trás e porta de vidro. */
function recepcao(s) {
  add(s, box(0.08, 3.5, 3.2, 0.01), mat(CONCRETO, 0.95), -3.86, 1.75, 14.0);
  // auréola quente atrás das letras: o logotipo parece flutuar na parede
  const brilho = canvasTexture(512, 256, (g) => { const k = g.createRadialGradient(256, 128, 10, 256, 128, 250); k.addColorStop(0, 'rgba(255,226,170,0.85)'); k.addColorStop(1, 'rgba(255,226,170,0)'); g.fillStyle = k; g.fillRect(0, 0, 512, 256); });
  const aura = add(s, new THREE.PlaneGeometry(3.0, 1.5), new THREE.MeshBasicMaterial({ map: brilho, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.55 }), -3.81, 1.95, 14.0, 0, Math.PI / 2); aura.castShadow = aura.receiveShadow = false;
  sign(s, -3.76, 1.72, 15.28, Math.PI / 2, 0.96);
  for (const z of [12.75, 15.25]) { add(s, cyl(0.05, 0.04, 0.12, 16), mat(PRETO, 0.4), -3.7, 3.3, z, 0, 0, Math.PI / 2 - 0.5); add(s, ball(0.035, 12), new THREE.MeshBasicMaterial({ color: '#fff3d6' }), -3.63, 3.27, z).castShadow = false; } // projetores
  // balcão ripado com tampo de pedra
  const balcao = movel(s, 'balcao', -2.4, 0, 14.0); movel(balcao, 'flores', 0.05, 1.08, 0.95, 0, { a: BRANCO }); movel(balcao, 'campainha', 0.2, 1.08, -0.35); movel(balcao, 'revistas', 0.12, 1.08, -0.85, 0.3); monitor(group(balcao, -0.1, 1.08 - DESK_Y, 0.25, -Math.PI / 2), 0, 0, { tela: 'atendimento', w: 0.62, giro: Math.PI });
  pendente(s, -1.2, 13.4, BRANCO); // longe da linha entre a câmera e o logotipo
  // porta de entrada, entreaberta, e o capacho
  const porta = group(s, -1.6, 0, 15.58); for (const x of [-0.65, 0.65]) add(porta, box(0.06, 2.4, 0.06, 0.01), mat(PRETO, 0.4), x, 1.2, 0); add(porta, box(1.36, 0.06, 0.06, 0.01), mat(PRETO, 0.4), 0, 2.4, 0);
  const folha = group(porta, -0.62, 0, 0, -0.75); const vf = add(folha, new THREE.BoxGeometry(1.2, 2.3, 0.02), FUME, 0.6, 1.17, 0); vf.castShadow = false; add(folha, box(1.22, 0.04, 0.035, 0.005), mat(PRETO, 0.4), 0.61, 2.32, 0); add(folha, box(1.22, 0.06, 0.035, 0.005), mat(PRETO, 0.4), 0.61, 0.04, 0); add(folha, cyl(0.012, 0.012, 0.7, 8), CROMO, 1.08, 1.1, -0.04);
  add(s, box(1.3, 0.012, 0.8, 0.004), mat('#2b2927', 1), -1.6, 0.012, 15.1).castShadow = false;
  // sofá de espera, de frente para quem chega
  movel(s, 'sofa', 1.35, 0, 13.12, 0, { a: '#4a4744', b: '#d6d2cb', c: C.mostarda }); movel(s, 'poltrona', 2.72, 0, 14.75, -Math.PI / 2 - 0.35, { a: '#8a8178', b: '#d6d2cb' }); movel(s, 'luminaria_pe', 2.85, 0, 13.1, Math.PI - 0.6, { a: PRETO });
  pendente(s, 1.4, 14.25, BRANCO);
}

/** Sala de reunião de vidro, com mesa longa e tela para videochamadas. */
function reuniao(s) {
  const vidro = (x0, z0, x1, z1) => { const len = Math.hypot(x1 - x0, z1 - z0), ao = x1 !== x0; const v = add(s, ao ? new THREE.BoxGeometry(len, 2.3, 0.012) : new THREE.BoxGeometry(0.012, 2.3, len), FUME, (x0 + x1) / 2, 1.15, (z0 + z1) / 2); v.castShadow = v.receiveShadow = false; for (const y of [0.03, 2.3]) add(s, ao ? new THREE.BoxGeometry(len, 0.05, 0.05) : new THREE.BoxGeometry(0.05, 0.05, len), mat(PRETO, 0.4), (x0 + x1) / 2, y, (z0 + z1) / 2); };
  vidro(3.3, 12.7, 5.1, 12.7); vidro(6.4, 12.7, 8.6, 12.7); vidro(8.6, 12.7, 8.6, 15.5); vidro(3.3, 12.7, 3.3, 15.5);
  // os mesmos móveis da sala em primeira pessoa: carvalho, couro escuro e luminárias pretas
  TAPETE(s, 5.95, 14.1, 4.3, 2.55, COR_TAPETE); movel(s, 'mesa_reuniao', 5.95, 0, 14.1); [[4.95, 13.8, C.mostarda], [6.7, 14.42, C.framboesa]].forEach(([x, z, a]) => movel(s, 'caneca', x, 0.758, z, 0.4, { a })); movel(s, 'vasinho', 5.95, 0.758, 14.1, 0, { a: C.creme }, 1.3); [[5.05, 14.42], [5.9, 13.75], [6.85, 13.78]].forEach(([x, z], i) => movel(s, 'cadernos', x, 0.758, z, i ? 0.1 : 3.2, { a: GRAFITE, b: C.creme }, 0.8));
  const couro = '#2b2927'; for (let i = 0; i < 3; i++) { const x = 5.05 + i * 0.9; chair(s, x, 13.2, couro, [0.1, -0.12, 0.08][i], 'cadeira_reuniao'); chair(s, x, 15.0, couro, Math.PI + [-0.1, 0.12, 0.05][i], 'cadeira_reuniao'); } chair(s, 4.05, 14.13, couro, Math.PI / 2, 'cadeira_reuniao');
  for (const x of [5.1, 5.95, 6.8]) pendente(s, x, 14.1);
  const tv = movel(s, 'tv_pe', 8.25, 0, 14.1, -Math.PI / 2);
  const tela = add(tv, new THREE.PlaneGeometry(1.43, 0.81), new THREE.MeshBasicMaterial({ toneMapped: false }), 0, 1.4, 0.027); tela.castShadow = false; return tela;
}

/** Copa: bancada com café, geladeira e mesa alta. */
function copa(s) {
  const b = movel(s, 'copa_bancada', 12.74, 0, 13.8), y = 0.9225; movel(b, 'cafeteira', 0.04, y, -0.72, 0, { a: C.framboesa }); movel(b, 'moedor', 0.04, y, -0.42); movel(b, 'fruteira', 0, y, 0.66); movel(b, 'vasinho', 0.2, y, 0.35, 0, { a: C.barro });
  movel(s, 'geladeira', 12.76, 0, 15.2); movel(s, 'prateleira_canecas', 12.99, 1.16, 13.95);
  movel(s, 'mesa_alta', 10.2, 0, 14.1); movel(s, 'caneca', 10.32, 1.06, 14.2, 0.3, { a: BRANCO }); movel(s, 'vasinho', 10.05, 1.06, 13.98, 0, { a: C.barro }); for (const [x, z] of [[10.85, 14.5], [10.65, 13.5], [10.15, 14.95]]) movel(s, 'banqueta', x, 0, z, x, { a: '#8a5a3c' });
  pendente(s, 10.2, 14.1);
}

/** Estúdio do Marketing: fundo escuro com neon, mesa de podcast e luz. */
function estudio(s) {
  const fundo = group(s, 15.3, 0, 12.8); add(fundo, box(2.6, 1.95, 0.08, 0.02), mat('#2a2d33', 0.9), 0, 0.975, 0);
  for (let i = 0; i < 12; i++) movel(fundo, 'painel_acustico', -1.05 + (i % 3) * 0.42, 0.42 + Math.floor(i / 3) * 0.42, 0.04, 0, { a: (i + Math.floor(i / 3)) % 2 ? '#3b3f49' : '#33363d' }).rotation.z = (i + Math.floor(i / 3)) % 2 ? Math.PI / 2 : 0;
  const neon = new THREE.MeshBasicMaterial({ color: '#ff5d8a' }), V = (a, b) => new THREE.Vector3(a, b, 0.07), coracao = Array.from({ length: 40 }, (_, i) => { const t = (i / 40) * Math.PI * 2; return V(0.75 + 0.02 * 16 * Math.sin(t) ** 3, 1.45 + 0.02 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))); });
  add(fundo, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coracao, true), 80, 0.025, 8, true), neon).castShadow = false;
  add(fundo, box(0.9, 0.3, 0.06, 0.03), mat('#2a2d33'), 0.75, 0.82, 0.06); const ar = add(fundo, new THREE.PlaneGeometry(0.82, 0.22), new THREE.MeshBasicMaterial({ map: canvasTexture(256, 70, (g) => { g.fillStyle = '#d8344f'; g.fillRect(0, 0, 256, 70); g.fillStyle = '#fff'; g.font = "700 44px 'Gabarito Variable', sans-serif"; g.textAlign = 'center'; g.fillText('NO AR', 128, 50); }), toneMapped: false }), 0.75, 0.82, 0.095); ar.castShadow = false;
  movel(s, 'mesa_estudio', 15.3, 0, 14.2); movel(s, 'mic_braco', 15.2, 0.76, 14.45, 2.5, { a: C.mostarda }); movel(s, 'mic_braco', 15.42, 0.76, 14.45, 0.7, { a: C.mostarda }); movel(s, 'caneca', 15.3, 0.76, 14.0, 0, { a: C.framboesa });
  // o estúdio é um dos poucos pontos de cor
  chair(s, 14.55, 14.18, '#cf3f63', Math.PI / 2); chair(s, 16.05, 14.18, '#3a3e46', -Math.PI / 2);
  movel(s, 'camera', 16.0, 0, 15.38, -2.55, {}, 0.88); movel(s, 'softbox', 13.72, 0, 13.35, 1.05);
}

/** Setor-modelo: quatro mesas do time, sala da PO, quadro de tarefas e tela de apresentação. */
function desenvolvimento(s, posto) {
  for (const [id, telas] of [['nina', 2], ['davi', 2], ['iris', 1], ['teo', 2]]) {
    const { g, m, poe } = station(s, posto(id), { tela: 'desenvolvimento', telas, bancada: true, apoio: '#2f4643' }); poe('caneca', 0.62, 0.84, 0.5, { a: { nina: C.framboesa, davi: '#3c5b7c', iris: C.mostarda, teo: C.petroleo }[id] });
    if (id === 'nina') poe('vasinho', m * 0.82, 1.12, 0, { a: C.creme }); if (id === 'davi') poe('pilha_livros', m * 0.8, 1.1, 0.2);
    if (id === 'iris') for (let i = 0; i < 3; i++) { add(g, box(0.07, 0.14, 0.012, 0.01), mat(C.tinta, 0.4), m * (0.62 + i * 0.11), DESK_Y + 0.075, 1.1, -0.25); add(g, new THREE.PlaneGeometry(0.06, 0.12), new THREE.MeshBasicMaterial({ color: ['#8fd0c4', '#f6cdd4', '#f5dfa6'][i] }), m * (0.62 + i * 0.11), DESK_Y + 0.077, 1.093, 0.25, Math.PI).castShadow = false; } // aparelhos de teste
  }
  // bancada compartilhada do time, com painéis entre os postos e pendentes
  movel(s, 'bancada', 8.82, 0, 1.4, 0, { a: '#4f7a73' }); for (const x of [5.3, 7.65, 10.0, 12.35]) pendente(s, x, 1.4);
  // servidores, aparador e pufes para conversar
  // portas, livros e luzes voltados para o time, com as costas no vidro
  movel(s, 'rack', 4.2, 0, 2.86, Math.PI, {}, 0.62); { const a = movel(s, 'aparador_g', 6.4, 0, 2.92, Math.PI, { a: '#4f7a73' }); movel(a, 'pendente_folha', -0.9, 0.72, 0, 0, { a: C.creme }); movel(a, 'livros_curto', -0.3, 0.72, 0); movel(a, 'fone', 0.25, 0.72, 0.02, 0.4, { a: C.mostarda }); movel(a, 'caixas', 0.75, 0.72, 0, -0.3, { a: '#4f7a73' }); }
  movel(s, 'pufe_saco', 11.98, 0, 2.62, -0.5, { a: '#4f7a73' }); movel(s, 'pufe_saco', 12.82, 0, 2.72, 0.3, { a: '#d9a640' });
  // sala da Bia
  { const { m, poe } = station(s, posto('bia'), { tela: 'estrategia', apoio: '#2f4643' }); poe('caneca', 0.6, 0.84, 0, { a: C.mostarda }); poe('cadernos', m * 0.74, 1.02, 0.2, { a: '#2f4643', b: C.mostarda }); movel(s, 'poltrona', 16.75, 0, 2.35, -Math.PI / 2 - 0.5, { a: '#4f7a73', b: C.mostarda }); movel(s, 'luminaria_pe', 17.05, 0, 1.55, Math.PI / 2 + 0.6, { a: PRETO });
    // lista de prioridades na parede da sala
    add(s, box(1.5, 1.15, 0.04, 0.02), mat(C.tinta, 0.5), 15.75, 1.85, -3.46); add(s, box(1.42, 1.07, 0.02, 0.01), mat(C.creme, 0.9), 15.75, 1.85, -3.435); for (let i = 0; i < 6; i++) { add(s, box(0.12, 0.1, 0.01, 0.003), mat([C.framboesa, C.framboesa, C.mostarda, C.mostarda, '#8fc4a5', '#8fc4a5'][i], 0.9), 15.2, 2.26 - i * 0.16, -3.42); add(s, box(0.9 - (i * 0.17) % 0.4, 0.03, 0.008, 0.003), mat('#8a8577', 0.9), 15.8 - ((i * 0.17) % 0.4) / 2, 2.26 - i * 0.16, -3.42); } }
  // quadro de tarefas e tela: o desenho vem da sprint
  add(s, box(4.9, 1.86, 0.06, 0.02), mat(PRETO, 0.6), 7.55, 1.75, -3.46); const luz = () => new THREE.MeshBasicMaterial({ toneMapped: false }), kanban = add(s, new THREE.PlaneGeometry(4.75, 1.73), new THREE.MeshBasicMaterial({ toneMapped: false, color: '#f2ece2' }), 7.55, 1.75, -3.425), tv = add(s, new THREE.PlaneGeometry(2.1, 1.18), luz(), 12.2, 1.75, -3.385); kanban.castShadow = tv.castShadow = false;
  add(s, box(2.2, 1.28, 0.07, 0.025), mat(C.tinta, 0.4), 12.2, 1.75, -3.43);
  const t = new THREE.MeshStandardMaterial({ color: '#2f9e8f', emissive: '#2f9e8f', emissiveIntensity: 0.3, roughness: 0.35 }), risco = (pts) => { add(s, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([a, b]) => new THREE.Vector3(12.2 + a, 2.92 + b, -3.4)), false, 'catmullrom', 0), 24, 0.045, 12), t); for (const q of [pts[0], pts.at(-1)]) add(s, ball(0.045, 12), t, 12.2 + q[0], 2.92 + q[1], -3.4); };
  risco([[-0.32, 0.26], [-0.62, 0], [-0.32, -0.26]]); risco([[0.12, 0.33], [-0.12, -0.33]]); risco([[0.32, 0.26], [0.62, 0], [0.32, -0.26]]);
  return { kanban, tv };
}

/** Mesas da Criação e de Operações, e o que mais elas têm. */
function demais(s, posto) {
  { const { g, poe } = station(s, posto('gil'), { tela: 'social', tampo: 'c', larg: 1.78, apoio: '#cfc6b4' }); poe('caneca', 0.56, 0.84, 0.3, { a: C.tinta }); poe('porta_canetas', 0.72, 1.14, 0, { a: C.petroleo }); [C.framboesa, C.mostarda, C.petroleo, C.barro].forEach((c, i) => add(g, box(0.09, 0.008, 0.12, 0.002), mat(c, 0.8), -0.64 + (i % 2) * 0.11, DESK_Y + 0.004, 1.02 + Math.floor(i / 2) * 0.14)); }
  { const { g, poe } = station(s, posto('julia'), { tela: 'social', tampo: 'c', larg: 1.78, apoio: '#cfc6b4' }); // claquete
    add(g, box(0.26, 0.17, 0.02, 0.006), mat(C.tinta, 0.6), 0.62, DESK_Y + 0.09, 1.1, -0.2); add(g, box(0.26, 0.035, 0.022, 0.004), mat(C.creme, 0.6), 0.62, DESK_Y + 0.2, 1.09, -0.2, 0, 0.16); poe('caneca', 0.6, 0.8, 0, { a: C.framboesa }); poe('caixas', -0.68, 1.12, 0.2, { a: C.framboesa }); }
  { const { m, poe } = station(s, posto('rui'), { tela: 'estrategia', larg: 1.7, apoio: '#33475e' }); poe('caneca', 0.6, 0.84, 0, { a: C.framboesa }); poe('papeis', m * 0.66, 1.08, 0.1, { a: C.gelo }); }
  { const { m, poe } = station(s, posto('helena'), { tela: 'estrategia', larg: 1.7, apoio: '#33475e' }); poe('papeis', m * 0.66, 1.08, 0.1, { a: '#8fc4a5' }); poe('calculadora', 0.62, 0.74, 0.1); poe('luminaria', -m * 0.72, 1.16, 0.6, { a: '#4a78b8' }); }
  // arquivos, impressora e extintor de operações
  [GRAFITE, '#e9e5dd', '#4a6a8c'].forEach((a, i) => movel(s, 'arquivo', 13.55, 0, 5.56 + i * 0.475, Math.PI / 2, { a })); movel(s, 'pendente_folha', 13.55, 1.18, 6.51, 0, { a: C.creme }); movel(s, 'impressora', 13.55, 0, 8.5, Math.PI / 2); movel(s, 'lixeira', 13.42, 0, 9.05); movel(s, 'extintor', 13.32, 0, 10.95);
}

// ---------- fusão: materiais lisos viram cor de vértice e várias peças passam a ser um só desenho ----------
const tintas = new Map();
const lisa = (m) => m.isMeshStandardMaterial && !m.userData.chao && !m.isMeshPhysicalMaterial && !m.map && !m.vertexColors && !m.transparent && m.emissive.getHex() === 0 && m.side === THREE.FrontSide;
const acabamento = (m) => `${[0.35, 0.6, 0.9].reduce((a, b) => (Math.abs(b - m.roughness) < Math.abs(a - m.roughness) ? b : a))}|${m.metalness > 0.3 ? 0.6 : 0}`;
function tinta(chave) { if (!tintas.has(chave)) { const [roughness, metalness] = chave.split('|').map(Number); tintas.set(chave, new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness })); } return tintas.get(chave); }
/** solta os triângulos e pinta os vértices com a cor do material */
function pintada(o, matriz) {
  const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), { position, normal } = g.attributes, n = position.count, f = new THREE.BufferGeometry(), N = new Float32Array(n * 3), K = new Float32Array(n * 3), c = o.material.color;
  for (let i = 0; i < n; i++) { N[i * 3] = normal.getX(i); N[i * 3 + 1] = normal.getY(i); N[i * 3 + 2] = normal.getZ(i); K[i * 3] = c.r; K[i * 3 + 1] = c.g; K[i * 3 + 2] = c.b; }
  f.setAttribute('position', position); f.setAttribute('normal', new THREE.BufferAttribute(N, 3)); f.setAttribute('color', new THREE.BufferAttribute(K, 3)); return f.applyMatrix4(matriz);
}
/** Funde as peças lisas e fixas que são filhas diretas do grupo. */
export function fundir(grupo) {
  const lotes = new Map();
  for (const o of grupo.children) {
    if (!o.isMesh || o.isSkinnedMesh || o.children.length || !o.frustumCulled || o.userData.vivo || o.geometry.userData.leve || !lisa(o.material)) continue;
    o.geometry.computeBoundingSphere(); const miudo = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < 0.016, k = `${acabamento(o.material)}#${miudo}`; if (!lotes.has(k)) lotes.set(k, []); lotes.get(k).push(o);
  }
  for (const [k, lista] of lotes) {
    if (lista.length < 2) continue; const [chave, miudo] = k.split('#'), m = add(grupo, mergeGeometries(lista.map((o) => { o.updateMatrix(); return pintada(o, o.matrix); })), tinta(chave)); m.castShadow = lista.some((o) => o.castShadow); m.userData.miudo = miudo === 'true'; lista.forEach((o) => o.removeFromParent());
  }
}

/** Junta as peças paradas por material: centenas de objetos viram poucas chamadas de desenho. */
export function bake(root, keep) {
  root.updateMatrixWorld(true);
  const buckets = new Map(), out = new THREE.Group(), gone = [];
  root.traverse((o) => {
    if (!o.isMesh || keep.has(o) || Array.isArray(o.material)) return;
    let p = o; while ((p = p.parent)) if (keep.has(p)) return;
    const plano = lisa(o.material), k = `${plano ? acabamento(o.material) : o.material.uuid}|${o.castShadow}|${o.receiveShadow}`;
    const kit = !plano && o.material.vertexColors, g = plano ? pintada(o, o.matrixWorld) : kit || !o.geometry.index ? o.geometry.clone() : o.geometry.toNonIndexed();
    if (!plano) for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', ...(kit ? ['color'] : [])].includes(n)) g.deleteAttribute(n);
    if (!plano) { g.clearGroups(); g.applyMatrix4(o.matrixWorld); }
    if (!buckets.has(k)) buckets.set(k, { ref: o, tom: plano ? tinta(acabamento(o.material)) : o.material, list: [] });
    buckets.get(k).list.push(g); gone.push(o);
  });
  for (const { ref, tom, list } of buckets.values()) { const m = add(out, mergeGeometries(list), tom); m.castShadow = ref.castShadow; m.receiveShadow = ref.receiveShadow; }
  gone.forEach((o) => { o.removeFromParent(); o.geometry.dispose(); });
  root.add(out);
}


/** Andar de baixo, em obra: a futura operação de iGaming. Estrutura aparente, andaime na frente e faixa de aviso. */
const BAIXO = -3.62; // piso do andar de baixo; o teto é a laje do escritório
function obra(root) {
  const s = new THREE.Group(); root.add(s);
  const { x0, x1, z0, z1 } = ROOM, W = x1 - x0, D = z1 - z0, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, alto = -0.31 - BAIXO;
  const concreto = mat('#b5b0a7', 0.95), bloco = new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTexture(512, 512, (g, w) => {
    g.fillStyle = '#c9c4bb'; g.fillRect(0, 0, w, w); const r = rng(4);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { g.fillStyle = `hsl(36, 6%, ${70 + r() * 8}%)`; g.fillRect(x * 128 + (y % 2) * 64 + 3, y * 64 + 3, 122, 58); }
  }) });
  bloco.map.wrapS = bloco.map.wrapT = THREE.RepeatWrapping;
  // laje de baixo e piso cru
  add(s, box(W + 0.2, 0.3, D + 0.2, 0.02), mat('#a9a49b', 0.9), mx - 0.1, BAIXO - 0.15, mz - 0.1);
  const piso = concreteTexture(); piso.wrapS = piso.wrapT = THREE.RepeatWrapping; piso.repeat.set(W / 4, D / 4);
  add(s, new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: piso, color: '#c8c2b8', roughness: 0.9 }), mx, BAIXO + 0.002, mz, -Math.PI / 2);
  // paredes de bloco subindo, ainda sem acabamento: a altura varia aos degraus
  const r = rng(12);
  for (let x = x0; x < x1 - 0.1; x += 1.6) { const h = x < 8 ? alto : Math.max(0.8, alto - (x - 8) * 0.2 - r() * 0.4), w = Math.min(1.6, x1 - x); const m = add(s, box(w, h, 0.2, 0), bloco, x + w / 2, BAIXO + h / 2, z0 - 0.1); m.material = bloco; scaleUV(m, w, h); }
  for (let z = z0; z < z1 - 0.1; z += 1.6) { const h = z < 6 ? alto : Math.max(0.6, alto - (z - 6) * 0.22 - r() * 0.4), w = Math.min(1.6, z1 - z); const m = add(s, box(0.2, h, w, 0), bloco, x0 - 0.1, BAIXO + h / 2, z + w / 2); scaleUV(m, w, h); }
  // pilares
  for (const x of [x0 + 0.2, 3.1, 10.2, x1 - 0.25]) for (const z of [z0 + 0.2, 6.1, z1 - 0.25]) add(s, box(0.36, alto, 0.36, 0.01), concreto, x, BAIXO + alto / 2, z);
  // andaime nas duas faces abertas
  const tubo = mat('#d8d4cc', 0.4, 0.6), tabua = mat('#d8c3a0', 0.85), amarelo = mat('#e3b23c', 0.6);
  const andaime = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 2.1), ao = bz === az;
    for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; for (const o of [0, 0.75]) add(s, cyl(0.025, 0.025, alto, 8), tubo, x + (ao ? 0 : o), BAIXO + alto / 2, z + (ao ? o : 0)); }
    for (const y of [0.05, 1.15, 2.3]) for (const o of [0, 0.75]) add(s, ao ? new THREE.CylinderGeometry(0.022, 0.022, len, 8).rotateZ(Math.PI / 2) : new THREE.CylinderGeometry(0.022, 0.022, len, 8).rotateX(Math.PI / 2), tubo, (ax + bx) / 2 + (ao ? 0 : o), BAIXO + y + 0.9, (az + bz) / 2 + (ao ? o : 0));
    for (const y of [2.23]) add(s, ao ? box(len, 0.04, 0.7, 0.01) : box(0.7, 0.04, len, 0.01), tabua, (ax + bx) / 2 + (ao ? 0 : 0.375), BAIXO + y, (az + bz) / 2 + (ao ? 0.375 : 0));
    for (let i = 0; i < n; i += 2) { const t = (i + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; add(s, ao ? box(2.3, 0.03, 0.03, 0) : box(0.03, 0.03, 2.3, 0), amarelo, x + (ao ? 0 : 0.8), BAIXO + 1.8, z + (ao ? 0.8 : 0), ao ? 0 : 0.85, 0, ao ? 0.85 : 0); }
  };
  // metade da frente fica aberta, para ver a obra
  andaime(10.2, z1 + 0.12, x1 - 0.2, z1 + 0.12);
  andaime(x1 + 0.12, z0 + 0.3, x1 + 0.12, z1 - 0.2);
  // tela laranja de proteção em alguns vãos
  const tela = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, roughness: 1, map: canvasTexture(128, 128, (g) => { g.strokeStyle = '#ff7a1a'; g.lineWidth = 6; for (let i = -128; i < 256; i += 18) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke(); g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke(); } }) });
  tela.map.wrapS = tela.map.wrapT = THREE.RepeatWrapping; tela.map.repeat.set(4, 4);
  add(s, new THREE.PlaneGeometry(3.2, alto - 0.1), tela, 15.6, BAIXO + alto / 2, z1 + 0.9).castShadow = false;
  add(s, new THREE.PlaneGeometry(4, alto - 0.1), tela, x1 + 0.9, BAIXO + alto / 2, 1.2, 0, Math.PI / 2).castShadow = false;
  // faixa da obra
  const faixa = canvasTexture(1400, 300, (g, w, h) => {
    g.fillStyle = '#1d2022'; g.fillRect(0, 0, w, h); for (let x = -40; x < w; x += 60) { g.fillStyle = '#e3b23c'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 30, 0); g.lineTo(x + 10, 26); g.lineTo(x - 20, 26); g.fill(); g.beginPath(); g.moveTo(x, h - 26); g.lineTo(x + 30, h - 26); g.lineTo(x + 10, h); g.lineTo(x - 20, h); g.fill(); }
    g.fillStyle = '#e3b23c'; g.font = "700 46px 'Gabarito Variable', sans-serif"; g.fillText('EM OBRA', 70, 120); g.fillStyle = '#fbf4e6'; g.font = "700 88px 'Gabarito Variable', sans-serif"; g.fillText('Operação iGaming', 70, 222);
    g.textAlign = 'right'; g.font = "500 44px 'Gabarito Variable', sans-serif"; g.fillStyle = '#cfcac0'; g.fillText('nova equipe · em breve', w - 70, 222);
  });
  const faixaMat = new THREE.MeshBasicMaterial({ map: faixa, toneMapped: false, side: THREE.DoubleSide }), f = add(s, new THREE.PlaneGeometry(5.6, 1.2), faixaMat, 6.6, BAIXO + 2.55, z1 - 0.2); f.castShadow = false;
  // a obra por dentro, perto das faces abertas
  const g = group(s, 0, BAIXO, 0);
  for (let i = 0; i < 6; i++) add(g, box(0.62, 0.16, 0.42, 0.06), mat('#d9cfb8', 0.95), 12.2 + (i % 3) * 0.64 - 0.64, 0.2 + Math.floor(i / 3) * 0.17, 13.6 + (i % 2) * 0.02); add(g, box(1.3, 0.12, 1.0, 0.01), tabua, 12.2, 0.06, 13.6); // sacos de cimento no palete
  for (const [x, z] of [[8.8, 14.6], [9.6, 14.9], [15.9, 10.4], [4.2, 14.8]]) { add(g, new THREE.ConeGeometry(0.16, 0.5, 16), mat('#ff7a1a', 0.6), x, 0.27, z); add(g, cyl(0.12, 0.13, 0.06, 16), mat(BRANCO, 0.6), x, 0.3, z); add(g, box(0.34, 0.03, 0.34, 0.01), mat('#ff7a1a', 0.6), x, 0.015, z); }
  // escada abre-fecha
  { const e = group(g, 14.4, 0, 12.6, 0.5); for (const sgn of [-1, 1]) { const l = group(e, 0, 0, sgn * 0.3); l.rotation.x = sgn * 0.2; for (const x of [-0.25, 0.25]) add(l, box(0.05, 2, 0.05, 0.01), amarelo, x, 1, 0); for (let k = 0; k < 5; k++) add(l, box(0.5, 0.03, 0.06, 0.01), amarelo, 0, 0.35 + k * 0.36, 0); } }
  // carrinho de mão
  { const c = group(g, 10.6, 0, 13.9, -0.8); add(c, box(0.6, 0.28, 0.9, 0.06), mat('#3e7a52', 0.5, 0.3), 0, 0.5, 0); add(c, new THREE.TorusGeometry(0.17, 0.05, 10, 20), mat(PRETO), 0, 0.2, 0.55, 0, Math.PI / 2); for (const x of [-0.22, 0.22]) add(c, box(0.04, 0.04, 1.3, 0.01), mat(PRETO), x, 0.46, -0.2); }
  // cavaletes com placas de gesso
  for (const z of [9.0, 11.0]) { for (const x of [15.2, 16.2]) add(g, box(0.06, 0.8, 0.5, 0.01), tabua, x, 0.4, z); add(g, box(1.4, 0.05, 0.6, 0.01), tabua, 15.7, 0.82, z); }
  for (let i = 0; i < 5; i++) add(g, box(1.2, 0.03, 2.4, 0.005), mat('#ece8e0', 0.9), 2.2, 0.03 + i * 0.035, 13.4, 0, 0.02 * i);
  // mesa provisória com a planta da nova sala e um capacete
  { const m = group(g, 6.4, 0, 13.2, 0.1); add(m, box(1.8, 0.04, 0.9, 0.01), tabua, 0, 0.9, 0); for (const x of [-0.8, 0.8]) for (const z of [-0.35, 0.35]) add(m, box(0.05, 0.9, 0.05, 0), tubo, x, 0.45, z);
    add(m, new THREE.PlaneGeometry(1.4, 0.75), new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTexture(560, 300, (c, w, h) => { c.fillStyle = '#2d5b8c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8f0f8'; c.lineWidth = 3; c.strokeRect(20, 20, w - 40, h - 40); for (let i = 0; i < 6; i++) { c.strokeRect(50 + (i % 3) * 160, 50 + Math.floor(i / 3) * 110, 120, 80); } }) }), 0, 0.925, 0, -Math.PI / 2);
    add(m, ball(0.16, 20), mat('#f2c230', 0.5), 0.62, 1.04, 0.2).scale.y = 0.7; add(m, cyl(0.2, 0.2, 0.02, 20), mat('#f2c230', 0.5), 0.62, 0.95, 0.2); }
  // caixas de equipamento para a futura equipe
  for (let i = 0; i < 7; i++) add(g, box(0.7, 0.5, 0.5, 0.02), mat('#c9a77a', 0.9), 0.6 + (i % 4) * 0.74, 0.25 + Math.floor(i / 4) * 0.5, 9.8 + (i % 2) * 0.05);
  // carretel de cabo e refletor de obra
  add(g, cyl(0.4, 0.4, 0.5, 24), tabua, 16.3, 0.4, 14.3, Math.PI / 2); add(g, cyl(0.25, 0.25, 0.52, 24), mat('#2a2c2e'), 16.3, 0.4, 14.3, Math.PI / 2);
  { const l = group(g, 3.6, 0, 11.8, 2.3); for (let k = 0; k < 3; k++) add(l, box(0.03, 1.5, 0.03, 0), mat(PRETO), Math.cos(k * 2.1) * 0.25, 0.7, Math.sin(k * 2.1) * 0.25, Math.sin(k * 2.1) * 0.2, 0, -Math.cos(k * 2.1) * 0.2); add(l, box(0.4, 0.3, 0.12, 0.02), mat('#e3b23c'), 0, 1.5, 0); add(l, new THREE.PlaneGeometry(0.34, 0.24), new THREE.MeshBasicMaterial({ color: '#fff6dc' }), 0, 1.5, 0.065).castShadow = false; }
  // fita zebrada entre os pilares da frente
  const zebra = new THREE.MeshBasicMaterial({ map: canvasTexture(256, 16, (c, w, h) => { for (let x = 0; x < w; x += 32) { c.fillStyle = '#e3b23c'; c.fillRect(x, 0, 16, h); c.fillStyle = '#1d2022'; c.fillRect(x + 16, 0, 16, h); } }) }); zebra.map.wrapS = THREE.RepeatWrapping; zebra.map.repeat.x = 6;
  for (const [a, b] of [[x0 + 0.2, 3.1], [3.1, 10.2]]) add(s, new THREE.PlaneGeometry(b - a, 0.08), zebra, (a + b) / 2, BAIXO + 1.0, z1 - 0.25).castShadow = false;
  s.traverse((o) => { if (o.isMesh) o.receiveShadow = false; }); // a laje de cima faria sombra em tudo: aqui a luz é a da obra
}
function scaleUV(m, w, h) { const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.6, uv.getY(i) * h / 1.6); }

export function createRoom(equipe) {
  const root = new THREE.Group();
  shell(root); pisos(root); board(root); for (const [x, n] of [[0.95, 0], [1.75, 2], [2.55, 1]]) { add(root, box(0.56, 0.7, 0.03, 0.01), mat(PRETO, 0.5), x, 2.75, -3.43); add(root, new THREE.PlaneGeometry(0.48, 0.62), new THREE.MeshStandardMaterial({ map: canvasTexture(240, 310, (c, W, H) => drawLayout(c, W, H, n)), roughness: 0.85 }), x, 2.75, -3.413).castShadow = false; } chair(root, -1.67, -0.6); shelf(root); flatFile(root); plotter(root);
  setores(root, (id) => equipe.find((p) => p.id === id).posto);
  for (const [n, x, z, g = 0, k = 1] of [['ficus', -3.4, -2.9, 0, 1.12], ['espada', -3.55, 0.9], ['bananeira', 3.2, -2.95, 1], ['ficus', 16.95, -3.0, 2], ['ficus_p', 13.92, -3.2, 1, 0.8], ['bananeira', -3.4, 13.05, 2, 1.05], ['ficus_p', 9.1, 15.15, 3], ['ficus', 13.65, 15.2, 4, 0.95], ['espada', 8.1, 15.2, 1], ['ficus_p', 0.0, 2.85, 0, 0.9], ['lixeira', -3.2, 0.1]]) movel(root, n, x, 0, z, g, {}, k);
  obra(root);
  divisorias(root); const { kanban, tv } = desenvolvimento(root, (id) => equipe.find((p) => p.id === id).posto); demais(root, (id) => equipe.find((p) => p.id === id).posto);
  const { screen, tablet } = desk(root);
  const sala = group(root, -0.55, 0, 12.7), { cat } = lounge(sala); recepcao(root); const telaReuniao = reuniao(root); copa(root); estudio(root);
  // os símbolos ficam fora da junção geral: somem quando a câmera se aproxima de alguém
  const simbolos = SETORES.filter((x) => x.icone).map((x) => { const g = icone(root, x.icone, x.placa[0], x.placa[1], x.cor); fundir(g); return g; });
  bake(root, new Set([screen, tablet, cat, kanban, tv, telaReuniao, ...simbolos]));
  return { root, simbolos, screen, tablet, cat, kanban, tv, telaReuniao };
}
