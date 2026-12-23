// A cidade em miniatura: a visão macro do ecossistema. No centro, a sede da off.ice (com o andar em obra);
// em volta, os clientes fictícios da demonstração e o bairro inteiro. Tudo original, desenhado por código.
// Método: uma planta só. O chão é um canvas com asfalto, faixas, calçadas, gramados, estacionamentos e praças;
// os lotes são placas de meio-fio que usam o mesmo desenho. Carros e pedestres andam sobre os mesmos traçados.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { add, box, cyl, ball, sign, bake } from './room.js';
import { C, mat, canvasTexture, rng } from './materials.js';
import { PROJETOS } from './projetos.js';

const V2 = THREE.Vector2, V3 = THREE.Vector3, PI = Math.PI;
const group = (parent, x = 0, y = 0, z = 0, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); return g; };

// ---------- traçado ----------
const H = 92, S = H * 2; // o núcleo desenhado vai de -H a H
const RUA = 9.5, h = RUA / 2, FAIXA = 2.2, CALCADA = 2.8, MEIO = 0.16, ANDAR = 3.4;
const ANEL = 30, ANEL_R = 14, FORA = 66, FORA_R = 16, ROTULA = 12.5;
const ROTULAS = [[0, FORA], [FORA, 0], [0, -FORA], [-FORA, 0]].map(([x, z]) => new V2(x, z));
const CRUZES = [[0, ANEL], [ANEL, 0], [0, -ANEL], [-ANEL, 0]].map(([x, z]) => new V2(x, z));
const QUADRANTES = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

/** cantos arredondados: cada vértice vira uma curva de raio r */
function filete(pts, raios, passo = 0.8) {
  const n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const b = pts[i], r = typeof raios === 'number' ? raios : raios[i];
    if (!r) { out.push(b.clone()); continue; }
    const a = pts[(i - 1 + n) % n], c = pts[(i + 1) % n], u1 = b.clone().sub(a), u2 = c.clone().sub(b), l1 = u1.length(), l2 = u2.length();
    u1.divideScalar(l1); u2.divideScalar(l2);
    const ang = Math.acos(THREE.MathUtils.clamp(u1.dot(u2), -1, 1)); if (ang < 0.02) { out.push(b.clone()); continue; }
    const lim = Math.max(Math.min(l1, l2) - 3.2, Math.min(l1, l2) * 0.5), t = Math.min(r * Math.tan(ang / 2), lim);
    const p0 = b.clone().addScaledVector(u1, -t), p2 = b.clone().addScaledVector(u2, t), k = Math.max(2, Math.ceil((t * ang) / passo));
    for (let j = 0; j <= k; j++) { const s = j / k, m = 1 - s; out.push(new V2(m * m * p0.x + 2 * m * s * b.x + s * s * p2.x, m * m * p0.y + 2 * m * s * b.y + s * s * p2.y)); }
  }
  return out;
}
/** pontos a distância constante, num laço fechado */
function reamostrar(pts, passo) {
  const p = [...pts, pts[0]], out = [p[0].clone()]; let resto = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], L = a.distanceTo(b); if (L < 1e-6) continue; let d = passo - resto;
    while (d <= L) { out.push(a.clone().lerp(b, d / L)); d += passo; }
    resto = L - (d - passo);
  }
  if (out.length > 2 && out.at(-1).distanceTo(out[0]) < passo * 0.5) out.pop();
  return out;
}
const tangente = (pts, i) => { const n = pts.length; return pts[(i + 1) % n].clone().sub(pts[(i - 1 + n) % n]).normalize(); };
/** desloca para a direita de quem anda (num laço anti-horário, para dentro) */
const deslocar = (pts, d) => pts.map((p, i) => { const t = tangente(pts, i); return new V2(p.x - t.y * d, p.y + t.x * d); });
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a.x * b.y - b.x * a.y; }, 0) / 2;
const ccw = (p) => (area(p) < 0 ? p.reverse() : p);
const afastar = (pts) => { for (const p of pts) for (const c of ROTULAS) { const d = p.distanceTo(c); if (d < ROTULA) p.sub(c).multiplyScalar(ROTULA / Math.max(d, 1e-3)).add(c); } return pts; };
const pertoDe = (x, z, lista, r) => lista.some((c) => Math.hypot(c.x - x, c.y - z) < r);

/** a faixa contorna a ilha da rotatória, com a ilha à esquerda */
function rotular(p, c, rl = 8.4, R0 = 14) {
  const n = p.length, k0 = p.findIndex((q) => q.distanceTo(c) >= R0); if (k0 < 0) return p;
  const q = [...p.slice(k0), ...p.slice(0, k0)], out = [];
  for (let i = 0; i < n; i++) {
    if (q[i].distanceTo(c) >= R0) { out.push(q[i]); continue; }
    let j = i; while (j < n && q[j].distanceTo(c) < R0) j++;
    const a = q[i - 1] ?? q[n - 1], b = q[j % n], d = q[i].clone().sub(a).normalize();
    const ta = Math.atan2(a.y - c.y, a.x - c.x), tb = Math.atan2(b.y - c.y, b.x - c.x), ra = a.distanceTo(c), rb = b.distanceTo(c);
    const sentido = Math.sign(-Math.sin(ta) * d.x + Math.cos(ta) * d.y) || 1;
    let dt = tb - ta; while (sentido > 0 && dt <= 0) dt += PI * 2; while (sentido < 0 && dt >= 0) dt -= PI * 2;
    const m = Math.ceil((Math.abs(dt) * rl) / 0.5);
    for (let k = 1; k < m; k++) {
      const t = k / m, e = THREE.MathUtils.smoothstep(t, 0, 0.3), f = THREE.MathUtils.smoothstep(t, 0.7, 1), r = ra + (rl - ra) * e + (rb - rl) * f, th = ta + dt * t;
      out.push(new V2(c.x + Math.cos(th) * r, c.y + Math.sin(th) * r));
    }
    i = j - 1;
  }
  return out;
}
function trajeto(pts, y = 0) { const cum = [0]; for (let i = 1; i <= pts.length; i++) cum.push(cum[i - 1] + pts[i - 1].distanceTo(pts[i % pts.length])); return { pts, cum, len: cum.at(-1), y }; }
function ponto(t, s, out, dir) {
  s = ((s % t.len) + t.len) % t.len; let lo = 0, hi = t.pts.length;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t.cum[m] <= s) lo = m; else hi = m; }
  const a = t.pts[lo], b = t.pts[(lo + 1) % t.pts.length], f = (s - t.cum[lo]) / (t.cum[lo + 1] - t.cum[lo] || 1);
  out.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f); dir.set(b.x - a.x, b.y - a.y).normalize();
}
const quadrado = (a, r) => filete([[a, a], [-a, a], [-a, -a], [a, -a]].map(([x, z]) => new V2(x, z)), r);
function rota(cantos, raios, volta) {
  let p = filete(cantos.map(([x, z]) => new V2(x, z)), raios); if (volta) p.reverse();
  p = deslocar(reamostrar(p, 0.5), FAIXA); for (const c of ROTULAS) p = rotular(p, c);
  return trajeto(reamostrar(p, 0.5));
}

// ---------- estado do kit (preenchido ao montar a cidade) ----------
let K = null;
const ocupado = (x, z, m = 0) => K.peg.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 + m && Math.abs(z - pz) < d / 2 + m) || K.bloq.some(([a, b, c, d]) => x > a - m && x < c + m && z > b - m && z < d + m);

// ---------- fachadas: um módulo (um vão por um andar) que se repete em escala real ----------
const MODS = new Map();
const MEDIDAS = { fita: [3, ANDAR], grade: [2.7, ANDAR], cortina: [1.6, ANDAR], tijolo: [2.8, ANDAR], loja: [3.2, 4.2], varanda: [3.4, ANDAR], casa: [3.2, 2.9], galpao: [2.2, 3], escuro: [1.8, 4.2] };
function modulo(tipo, cor, extra) {
  const k = `${tipo}|${cor}|${extra ?? ''}`; if (MODS.has(k)) return MODS.get(k);
  const N = 128, [mw, mh] = MEDIDAS[tipo];
  const desenho = (g, rug) => {
    const P = (c, r) => (rug ? r : c), vidro = (x, y, w, hh, claro = '#b6c6ce', escuro = '#56697a') => {
      if (rug) { g.fillStyle = '#3a3a3a'; g.fillRect(x, y, w, hh); return; }
      const k2 = g.createLinearGradient(x, y, x + w * 0.4, y + hh); k2.addColorStop(0, claro); k2.addColorStop(1, escuro); g.fillStyle = k2; g.fillRect(x, y, w, hh);
      g.fillStyle = 'rgba(255,255,255,0.13)'; g.beginPath(); g.moveTo(x + w * 0.15, y + hh); g.lineTo(x + w * 0.55, y); g.lineTo(x + w * 0.75, y); g.lineTo(x + w * 0.35, y + hh); g.fill();
    };
    g.fillStyle = P(cor, '#d6d6d6'); g.fillRect(0, 0, N, N);
    if (tipo === 'fita') {
      vidro(0, N * 0.1, N, N * 0.56); g.fillStyle = P(extra ?? '#dfe2e2', '#8a8a8a'); g.fillRect(0, N * 0.1, 3, N * 0.56); g.fillRect(N / 2 - 1, N * 0.1, 2, N * 0.56);
      if (!rug) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, N * 0.1, N, 3); }
    } else if (tipo === 'grade' || tipo === 'casa') {
      const [x0, x1, y0, y1] = tipo === 'casa' ? [0.3, 0.7, 0.24, 0.66] : [0.2, 0.8, 0.18, 0.74];
      g.fillStyle = P(extra ?? '#f4f2ee', '#9a9a9a'); g.fillRect(N * x0 - 4, N * y0 - 4, N * (x1 - x0) + 8, N * (y1 - y0) + 8);
      vidro(N * x0, N * y0, N * (x1 - x0), N * (y1 - y0)); if (!rug) { g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(N * x0, N * y0, N * (x1 - x0), 4); g.fillRect(N * x0, N * y0, 4, N * (y1 - y0)); }
      g.fillStyle = P('#f6f4f0', '#a0a0a0'); g.fillRect(N * x0 - 6, N * y1 + 4, N * (x1 - x0) + 12, 5);
    } else if (tipo === 'cortina' || tipo === 'escuro') {
      if (tipo === 'escuro') vidro(0, 0, N, N, '#5c6c74', '#1f272c'); else vidro(0, 0, N, N);
      g.fillStyle = P(extra ?? cor, '#7a7a7a'); g.fillRect(0, 0, 3, N); g.fillRect(0, N * 0.88, N, N * 0.12);
    } else if (tipo === 'tijolo') {
      if (!rug) { const r = rng(3); for (let y = 0; y < N; y += 8) for (let x = -(y % 16 ? 8 : 0); x < N; x += 16) { g.fillStyle = `hsl(14, ${38 + r() * 10}%, ${42 + r() * 8}%)`; g.fillRect(x + 1, y + 1, 14, 6); } }
      g.fillStyle = P('#efe9df', '#9a9a9a'); g.fillRect(N * 0.2 - 5, N * 0.18 - 5, N * 0.6 + 10, N * 0.56 + 10); vidro(N * 0.2, N * 0.18, N * 0.6, N * 0.56);
      g.fillStyle = P('#e5dccd', '#a0a0a0'); g.fillRect(N * 0.16, N * 0.1, N * 0.68, 6); g.fillRect(N * 0.17, N * 0.78, N * 0.66, 5);
    } else if (tipo === 'loja') {
      g.fillStyle = P(cor, '#c0c0c0'); g.fillRect(0, 0, N, N * 0.2);
      vidro(4, N * 0.25, N - 8, N * 0.75, '#e9dcc4', '#8c7c66'); g.fillStyle = P('#2a2c2e', '#707070'); g.fillRect(0, N * 0.23, 4, N); g.fillRect(N - 4, N * 0.23, 4, N); g.fillRect(0, N * 0.23, N, 3); g.fillRect(N / 2 - 1, N * 0.25, 2, N);
    } else if (tipo === 'varanda') {
      vidro(N * 0.12, N * 0.12, N * 0.76, N * 0.72); g.fillStyle = P(extra ?? '#6f8796', '#808080'); g.fillRect(N * 0.06, N * 0.6, N * 0.88, 3);
      if (!rug) { g.fillStyle = 'rgba(220,232,236,0.45)'; g.fillRect(N * 0.06, N * 0.6, N * 0.88, N * 0.24); }
      g.fillStyle = P('#f6f4f0', '#a0a0a0'); g.fillRect(0, N * 0.84, N, N * 0.08);
    } else if (tipo === 'galpao') {
      if (!rug) for (let x = 0; x < N; x += 8) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(x, 0, 3, N); }
      g.fillStyle = P('#e9e7e2', '#a0a0a0'); g.fillRect(0, 0, N, 8);
    }
  };
  const t = canvasTexture(N, N, (g) => desenho(g, false)), rt = canvasTexture(N, N, (g) => desenho(g, true));
  rt.colorSpace = THREE.NoColorSpace; for (const x of [t, rt]) x.wrapS = x.wrapT = THREE.RepeatWrapping;
  const m = { m: new THREE.MeshStandardMaterial({ map: t, roughnessMap: rt, roughness: 1, metalness: 0.06 }), mw, mh }; MODS.set(k, m); return m;
}
/** as quatro paredes, com o módulo repetido um número inteiro de vezes em cada face */
function paredes(w, a, d, mw, mh) {
  const faces = [], lado = (L, x, z, ry) => {
    const g = new THREE.PlaneGeometry(L, a), uv = g.attributes.uv, ru = Math.max(1, Math.round(L / mw)), rv = Math.max(1, Math.round(a / mh));
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
    g.rotateY(ry); g.translate(x, a / 2, z); faces.push(g);
  };
  lado(w, 0, d / 2, 0); lado(w, 0, -d / 2, PI); lado(d, w / 2, 0, PI / 2); lado(d, -w / 2, 0, -PI / 2);
  return mergeGeometries(faces);
}
function volume(g, x, y0, z, w, a, d, tipo, cor, extra, material) {
  const md = material ? { m: material, mw: w, mh: a } : modulo(tipo, cor, extra); return add(g, paredes(w, a, d, md.mw, md.mh), md.m, x, y0, z);
}
let _cascalho = null, _solar = null;
const CASCALHO = () => _cascalho ??= new THREE.MeshStandardMaterial({ color: '#d3d0c9', roughness: 0.95, map: canvasTexture(128, 128, (g, w) => { const r = rng(8); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.06})`; g.fillRect(r() * w, r() * w, 2, 2); } }) });
const SOLAR = () => {
  if (_solar) return _solar;
  const t = canvasTexture(64, 104, (g, w, hh) => { g.fillStyle = '#23324d'; g.fillRect(0, 0, w, hh); g.strokeStyle = '#3e577c'; g.lineWidth = 1; for (let x = 0; x <= w; x += 10.6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh); g.stroke(); } for (let y = 0; y <= hh; y += 10.4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.strokeStyle = '#c9ced3'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, hh - 3); });
  t.wrapS = THREE.RepeatWrapping; return (_solar = new THREE.MeshStandardMaterial({ map: t, roughness: 0.32, metalness: 0.25 }));
};
function placas(g, x0, x1, y, z) {
  const L = x1 - x0, geo = new THREE.PlaneGeometry(L, 1.6), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.max(1, Math.round(L)));
  add(g, geo, SOLAR(), (x0 + x1) / 2, y + 0.6, z, -PI / 2 + 0.32).receiveShadow = false;
  add(g, box(L, 0.45, 0.08, 0), mat('#5f6468', 0.6), (x0 + x1) / 2, y + 0.3, z - 0.7);
}
function maquina(g, x, y, z) { add(g, box(1.7, 1.0, 1.3, 0.06), mat('#cbc8c1', 0.6), x, y + 0.5, z); add(g, cyl(0.45, 0.45, 0.06, 14), mat('#5a5d60', 0.6), x + 0.3, y + 1.03, z); }
function telhado(g, x, y, z, w, d, { cor = '#e7e4de', equip = true, solar = 0.5, escuro = false } = {}) {
  add(g, box(w, 0.3, d, 0), escuro ? mat('#3b3e41', 0.9) : CASCALHO(), x, y + 0.15, z);
  const p = 0.3, a = 0.75, pm = mat(cor, 0.9);
  add(g, box(w, a, p, 0), pm, x, y + a / 2, z + d / 2 - p / 2); add(g, box(w, a, p, 0), pm, x, y + a / 2, z - d / 2 + p / 2);
  add(g, box(p, a, d - 2 * p, 0), pm, x + w / 2 - p / 2, y + a / 2, z); add(g, box(p, a, d - 2 * p, 0), pm, x - w / 2 + p / 2, y + a / 2, z);
  if (!equip) return;
  const r = K.r, sala = w > 9 && d > 9;
  if (sala) add(g, box(3.2, 2.6, 2.8, 0.04), mat('#dcd9d2', 0.85), x - w / 2 + 2.4, y + 1.6, z - d / 2 + 2.2);
  const nm = Math.max(1, Math.floor((w * d) / 110));
  for (let i = 0; i < nm; i++) maquina(g, x + (r() - 0.5) * (w - 4), y + 0.3, z + 1 + r() * (d / 2 - 3));
  if (solar > 0 && w > 6 && d > 6) {
    const linhas = Math.max(1, Math.floor((d / 2 - 1) / 2.2)), n = Math.max(1, Math.round(linhas * solar * 2));
    for (let i = 0; i < Math.min(n, linhas); i++) placas(g, x - w / 2 + (sala ? 4.4 : 1.2), x + w / 2 - 1.2, y + 0.3, z - d / 2 + 1.8 + i * 2.2);
  }
}
/** um prédio comum: térreo de loja, andares, faixas de laje e o telhado equipado */
function predio(s, x, z, w, d, o = {}) {
  const { andares = 4, tipo = 'fita', cor = '#eceae4', extra, terreo = 'loja', corTerreo = '#3b4246', banda, ry = 0, y0 = 0, equip = true, solar = 0.5, teto, escuro = false } = o;
  const g = group(s, x, MEIO + y0, z, ry); let y = 0;
  if (terreo) { volume(g, 0, 0, 0, w - 0.5, 4.2, d - 0.5, terreo, corTerreo); y = 4.2; add(g, box(w + 0.2, 0.4, d + 0.2, 0), mat(banda ?? cor, 0.85), 0, y, 0); }
  const A = andares * ANDAR; volume(g, 0, y, 0, w, A, d, tipo, cor, extra);
  if (banda || tipo === 'fita' || tipo === 'cortina') for (let i = 1; i < andares; i++) add(g, box(w + 0.18, 0.18, d + 0.18, 0), mat(banda ?? cor, 0.85), 0, y + i * ANDAR, 0);
  y += A; telhado(g, 0, y, 0, w, d, { cor: teto ?? (tipo === 'cortina' ? '#d9dcdc' : cor), equip, solar, escuro });
  if (!y0) K.peg.push([x, z, ry ? d : w, ry ? w : d]);
  return { g, topo: y0 + y + MEIO + 0.3 };
}
function casa(s, x, z, ry, cor, corTelhado) {
  const g = group(s, x, MEIO, z, ry), w = 7, d = 8.5, a = 5.8;
  volume(g, 0, 0, 0, w, a, d, 'casa', cor);
  const tri = new THREE.Shape([new V2(-w / 2 - 0.5, 0), new V2(w / 2 + 0.5, 0), new V2(0, 2.6)]);
  add(g, new THREE.ExtrudeGeometry(tri, { depth: d + 0.6, bevelEnabled: false }).translate(0, 0, -(d + 0.6) / 2), mat(corTelhado, 0.85), 0, a, 0);
  add(g, box(0.7, 1.6, 0.7, 0), mat('#b9b2a6', 0.9), w * 0.22, a + 1.6, -d * 0.2);
  K.peg.push([x, z, ry ? d : w, ry ? w : d]);
}

// ---------- letreiro em letras de volume, na fonte da marca ----------
function letrasGeo(texto, cap = 2, fundo = 0.7) {
  const F = 140, pad = 18, cv = document.createElement('canvas'), g = cv.getContext('2d'), fonte = `800 ${F}px 'Gabarito Variable', sans-serif`;
  g.font = fonte; const W = Math.ceil(g.measureText(texto).width) + pad * 2, Hh = Math.ceil(F * 1.3) + pad * 2, base = pad + F;
  cv.width = W; cv.height = Hh; g.font = fonte; g.fillStyle = '#000'; g.fillText(texto, pad, base);
  const px = g.getImageData(0, 0, W, Hh).data, st = 2, nx = Math.floor(W / st), ny = Math.floor(Hh / st), A = (i, j) => (i < 0 || j < 0 || i >= nx || j >= ny ? 0 : px[(j * st * W + i * st) * 4 + 3] / 255);
  // quadrados marchantes, com o ponto interpolado em cada aresta
  const pts = new Map(), pt = (key, ax, ay, bx, by) => { if (!pts.has(key)) { const fa = A(ax, ay), fb = A(bx, by), t = (0.5 - fa) / (fb - fa || 1e-6); pts.set(key, new V2((ax + (bx - ax) * t) * st, (ay + (by - ay) * t) * st)); } return key; };
  const T = (i, j) => pt(`h${i},${j}`, i, j, i + 1, j), B = (i, j) => pt(`h${i},${j + 1}`, i, j + 1, i + 1, j + 1), L = (i, j) => pt(`v${i},${j}`, i, j, i, j + 1), R = (i, j) => pt(`v${i + 1},${j}`, i + 1, j, i + 1, j + 1);
  const TAB = { 1: [[L, B]], 2: [[B, R]], 3: [[L, R]], 4: [[T, R]], 5: [[T, R], [L, B]], 6: [[T, B]], 7: [[L, T]], 8: [[L, T]], 9: [[T, B]], 10: [[L, T], [B, R]], 11: [[T, R]], 12: [[L, R]], 13: [[B, R]], 14: [[L, B]] };
  const segs = [], viz = new Map(), liga = (k, s) => { if (!viz.has(k)) viz.set(k, []); viz.get(k).push(s); };
  for (let j = -1; j < ny; j++) for (let i = -1; i < nx; i++) {
    const c = (A(i, j) > 0.5 ? 8 : 0) | (A(i + 1, j) > 0.5 ? 4 : 0) | (A(i + 1, j + 1) > 0.5 ? 2 : 0) | (A(i, j + 1) > 0.5 ? 1 : 0);
    for (const [e1, e2] of TAB[c] ?? []) { const s = [e1(i, j), e2(i, j)]; segs.push(s); liga(s[0], segs.length - 1); liga(s[1], segs.length - 1); }
  }
  const usado = new Uint8Array(segs.length), lacos = [];
  for (let s0 = 0; s0 < segs.length; s0++) {
    if (usado[s0]) continue; const laco = [segs[s0][0]]; let s = s0, fim = segs[s0][1]; usado[s] = 1;
    while (fim !== laco[0]) { laco.push(fim); const prox = viz.get(fim).find((x) => !usado[x]); if (prox == null) break; usado[prox] = 1; fim = segs[prox][0] === fim ? segs[prox][1] : segs[prox][0]; }
    if (laco.length > 4) lacos.push(simplificar(laco.map((k) => pts.get(k)), 0.6));
  }
  // contornos de fora e furos (o miolo do "a", do "o"...)
  const dentro = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };
  const info = lacos.map((l, i) => ({ l, area: Math.abs(area(l)), pais: lacos.filter((o, k) => k !== i && dentro(l[0], o)) }));
  const formas = new Map();
  for (const f of info) if (f.pais.length % 2 === 0) formas.set(f.l, new THREE.Shape(f.l.map((p) => new V2(p.x, base - p.y))));
  for (const f of info) if (f.pais.length % 2 === 1) { const pai = info.filter((o) => f.pais.includes(o.l) && o.pais.length === f.pais.length - 1).sort((a, b) => a.area - b.area)[0]; formas.get(pai?.l)?.holes.push(new THREE.Path(f.l.map((p) => new V2(p.x, base - p.y)))); }
  const k = cap / (F * 0.7), geo = new THREE.ExtrudeGeometry([...formas.values()], { depth: fundo / k, bevelEnabled: true, bevelThickness: 0.05 / k, bevelSize: 0.04 / k, bevelSegments: 2, curveSegments: 2 });
  geo.scale(k, k, k); geo.computeBoundingBox(); const bb = geo.boundingBox; geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
  return geo;
}
function simplificar(p, eps) {
  if (p.length < 4) return p; const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const pilha = [[0, p.length - 1]];
  while (pilha.length) { const [a, b] = pilha.pop(); let md = 0, mi = -1; const A = p[a], B = p[b], dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1e-6; for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * p[i].x - dx * p[i].y + B.x * A.y - B.y * A.x) / L; if (d > md) { md = d; mi = i; } } if (md > eps) { keep[mi] = 1; pilha.push([a, mi], [mi, b]); } }
  return p.filter((_, i) => keep[i]);
}
function letras(s, texto, cor, x, y, z, ry = 0, cap = 1.6) {
  const m = add(s, letrasGeo(texto, cap, Math.max(0.45, cap * 0.32)), mat(cor, 0.35), x, y, z, 0, ry); return m;
}

// ---------- o chão: canvas com a planta inteira ----------
const COR = { asfalto: '#3f4347', calcada: '#d7d2c8', meio: '#ece8e0', grama: '#9bb878', pavimento: '#d9cfbf', caminho: '#e3d7c0', vaga: '#565b60' };
const P = {
  ret(g, x0, z0, x1, z1, cor) { g.fillStyle = cor; g.fillRect(x0, z0, x1 - x0, z1 - z0); },
  pavimento(g, x0, z0, x1, z1, cor = COR.pavimento) { P.ret(g, x0, z0, x1, z1, cor); g.strokeStyle = 'rgba(90,80,66,0.14)'; g.lineWidth = 0.05; g.beginPath(); for (let x = x0; x <= x1; x += 1.2) { g.moveTo(x, z0); g.lineTo(x, z1); } for (let z = z0; z <= z1; z += 1.2) { g.moveTo(x0, z); g.lineTo(x1, z); } g.stroke(); },
  caminho(g, pts, larg = 2.2, cor = COR.caminho) { g.strokeStyle = cor; g.lineWidth = larg; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); },
  poly(g, pts, cor) { g.fillStyle = cor; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); },
};
/** estacionamento pintado, com carros parados nas vagas */
function estacionamento(x0, z0, x1, z1, ocup = 0.7, y = 0) {
  const fileiras = z1 - z0 >= 15 ? [[z0, 1], [z1 - 5, -1]] : [[z0, 1]];
  if (!y) K.pinta.push((g) => {
    P.ret(g, x0, z0, x1, z1, COR.vaga); g.strokeStyle = 'rgba(238,236,228,0.85)'; g.lineWidth = 0.12; g.beginPath();
    for (const [zf] of fileiras) for (let x = x0 + 0.4; x <= x1 - 0.3; x += 2.5) { g.moveTo(x, zf); g.lineTo(x, zf + 5); }
    g.stroke();
  });
  for (const [zf, lado] of fileiras) for (let x = x0 + 0.4; x + 2.5 <= x1 - 0.3; x += 2.5) if (K.r() < ocup) K.estac.push([x + 1.25, y + MEIO, zf + 2.5, lado > 0 ? 0 : PI]);
  if (!y) K.bloq.push([x0, z0, x1, z1]);
}

// ---------- vegetação ----------
const arvoresEm = (x, z, n, raio, k = 1, tipo = 0) => { for (let i = 0; i < n; i++) { const a = K.r() * 7, d = Math.sqrt(K.r()) * raio; K.arv.push([x + Math.cos(a) * d, z + Math.sin(a) * d, k * (0.75 + K.r() * 0.5), tipo]); } };
function palmeira(s, x, z, alt = 7) {
  const g = group(s, x, MEIO, z, K.r() * 6), tronco = mat('#8f7356', 0.9), folha = mat('#4f8f4c', 0.8);
  for (let i = 0; i < 5; i++) add(g, cyl(0.2 - i * 0.02, 0.24 - i * 0.02, alt / 5, 7), tronco, i * 0.12, alt / 10 + (i * alt) / 5, 0, 0, 0, -0.04);
  for (let k = 0; k < 7; k++) { const a = (k / 7) * PI * 2; add(g, box(3.0, 0.08, 0.75, 0.02), folha, 0.6 + Math.cos(a) * 1.3, alt + 0.1, Math.sin(a) * 1.3, 0, -a, -0.38); }
}

// ---------- a sede ----------
function janelasEscritorio() {
  const t = canvasTexture(1024, 160, (c, w, hh) => {
    const r = rng(9), y0 = hh * 0.16, y1 = hh * 0.84;
    c.fillStyle = '#f1efe9'; c.fillRect(0, 0, w, hh);
    const k = c.createLinearGradient(0, y0, 0, y1); k.addColorStop(0, '#fff3da'); k.addColorStop(1, '#d6c3a2'); c.fillStyle = k; c.fillRect(0, y0, w, y1 - y0);
    c.fillStyle = 'rgba(255,255,255,0.85)'; for (let x = 20; x < w; x += 90) c.fillRect(x, y0 + 5, 52, 4);
    for (let i = 0; i < 26; i++) {
      const x = 16 + i * 38 + r() * 14; if (r() < 0.22) continue;
      c.fillStyle = ['#34373a', '#e8875b', '#2f9e8f', '#8a6fc4', '#e0577f', '#4a78b8'][Math.floor(r() * 6)]; c.fillRect(x - 9, y1 - 50, 18, 34);
      c.fillStyle = ['#e2b48c', '#b97850', '#8d5a3b', '#f0c8a4'][Math.floor(r() * 4)]; c.beginPath(); c.arc(x, y1 - 58, 9, 0, 7); c.fill();
    }
    c.fillStyle = '#8f8473'; c.fillRect(0, y1 - 20, w, 7);
    for (let x = 0; x < w; x += 64) { c.fillStyle = '#2a2d30'; c.fillRect(x, y0, 4, y1 - y0); }
    c.fillStyle = 'rgba(255,255,255,0.12)'; for (let x = 0; x < w; x += 256) { c.beginPath(); c.moveTo(x + 30, y1); c.lineTo(x + 110, y0); c.lineTo(x + 150, y0); c.lineTo(x + 70, y1); c.fill(); }
  });
  return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.22, roughness: 0.35 });
}
function andaime(g, ax, az, bx, bz, ox, oz, y0, alto) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.4)), ry = -Math.atan2(bz - az, bx - ax), tubo = mat('#d6d3cc', 0.45, 0.5), tabua = mat('#cfb48a', 0.85);
  for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; for (const o of [0, 1]) add(g, box(0.09, alto, 0.09, 0), tubo, x + ox * o, y0 + alto / 2, z + oz * o); }
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  for (const y of [1.3, 2.6, alto - 0.1]) for (const o of [0, 1]) add(g, box(L, 0.07, 0.07, 0), tubo, mx + ox * o, y0 + y, mz + oz * o, 0, ry);
  for (const y of [1.25, 2.55]) add(g, box(L, 0.06, 0.8, 0), tabua, mx + ox / 2, y0 + y, mz + oz / 2, 0, ry);
}
function sede(s) {
  const W = 22, D = 20, A = 4.2, g = group(s, -3, MEIO, -3), branco = mat('#eceae5', 0.7), concreto = mat('#bdb8ae', 0.92), bloco = mat('#cbc5bb', 0.95);
  // térreo: vidro escuro recuado atrás de pilares claros, marquise na entrada
  volume(g, 0, 0, 0, W - 1.4, A, D - 1.4, 'escuro', '#262c30');
  for (let i = 0; i <= 6; i++) { const x = -W / 2 + 0.35 + (i * (W - 0.7)) / 6; for (const z of [-D / 2 + 0.35, D / 2 - 0.35]) add(g, box(0.55, A, 0.55, 0), branco, x, A / 2, z); }
  for (let i = 1; i < 5; i++) { const z = -D / 2 + 0.35 + (i * (D - 0.7)) / 5; for (const x of [-W / 2 + 0.35, W / 2 - 0.35]) add(g, box(0.55, A, 0.55, 0), branco, x, A / 2, z); }
  add(g, box(9, 0.32, 3.6, 0.02), branco, 4, A - 0.55, D / 2 + 1.7); add(g, box(W + 0.3, 0.45, D + 0.3, 0), mat('#e2ded7', 0.85), 0, A + 0.22, 0);
  // andar em obra: estrutura aparente, bloco subindo nos fundos, andaime e tela na frente
  const y1 = A + 0.45, A1 = A - 0.45;
  for (const x of [-W / 2 + 0.45, -W / 6, W / 6, W / 2 - 0.45]) for (const z of [-D / 2 + 0.45, 0, D / 2 - 0.45]) add(g, box(0.6, A1, 0.6, 0), concreto, x, y1 + A1 / 2, z);
  for (let x = -W / 2; x < W / 2 - 0.1; x += 1.6) { const a = x < 1 ? A1 : Math.max(0.8, A1 - (x - 1) * 0.3); add(g, box(1.6, a, 0.25, 0), bloco, x + 0.8, y1 + a / 2, -D / 2 + 0.2); }
  for (let z = -D / 2; z < D / 2 - 0.1; z += 1.6) { const a = z < -1 ? A1 : Math.max(0.6, A1 - (z + 1) * 0.32); add(g, box(0.25, a, 1.6, 0), bloco, -W / 2 + 0.2, y1 + a / 2, z + 0.8); }
  for (const [x, z, w, d, a, c] of [[-4, 2, 1.2, 1.0, 0.9, '#d8cdb8'], [-2.6, 2.2, 1.2, 1.0, 0.6, '#d8cdb8'], [3, -3, 2.4, 1.2, 0.5, '#c9a46c'], [6, 4, 1.4, 1.4, 1.2, '#9ca2a6']]) add(g, box(w, a, d, 0.02), mat(c, 0.9), x, y1 + a / 2, z);
  andaime(g, -W / 2 + 4, D / 2 + 0.5, W / 2 + 0.5, D / 2 + 0.5, 0, 0.9, y1 - 0.2, A1 + 0.3);
  andaime(g, W / 2 + 0.5, -D / 2, W / 2 + 0.5, D / 2 + 0.5, 0.9, 0, y1 - 0.2, A1 + 0.3);
  const tela = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, roughness: 1, map: canvasTexture(128, 128, (c) => { c.strokeStyle = '#ff7a1a'; c.lineWidth = 7; for (let i = -128; i < 256; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 128, 128); c.stroke(); c.beginPath(); c.moveTo(i + 128, 0); c.lineTo(i, 128); c.stroke(); } }) });
  tela.map.wrapS = tela.map.wrapT = THREE.RepeatWrapping; tela.map.repeat.set(5, 3);
  add(g, new THREE.PlaneGeometry(9, A1), tela, W / 2 + 1.5, y1 + A1 / 2, -4.5, 0, PI / 2).castShadow = false;
  const faixa = canvasTexture(1400, 280, (c, w, hh) => {
    c.fillStyle = '#1d2022'; c.fillRect(0, 0, w, hh); for (let x = -40; x < w; x += 60) { c.fillStyle = '#e3b23c'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 30, 0); c.lineTo(x + 10, 24); c.lineTo(x - 20, 24); c.fill(); c.beginPath(); c.moveTo(x, hh - 24); c.lineTo(x + 30, hh - 24); c.lineTo(x + 10, hh); c.lineTo(x - 20, hh); c.fill(); }
    c.fillStyle = '#e3b23c'; c.font = "700 50px 'Gabarito Variable', sans-serif"; c.fillText('EM OBRA', 70, 112); c.fillStyle = '#fbf4e6'; c.font = "700 92px 'Gabarito Variable', sans-serif"; c.fillText('Operação iGaming', 70, 210);
  });
  add(g, new THREE.PlaneGeometry(11, 2.2), new THREE.MeshBasicMaterial({ map: faixa, toneMapped: false }), 3.5, y1 + A1 * 0.55, D / 2 + 1.5).castShadow = false;
  // escritório: a faixa de vidro mostra a equipe trabalhando
  const y2 = y1 + A1; add(g, box(W + 0.3, 0.45, D + 0.3, 0), mat('#e2ded7', 0.85), 0, y2 + 0.22, 0);
  volume(g, 0, y2 + 0.45, 0, W, A, D, null, null, null, janelasEscritorio());
  const y3 = y2 + 0.45 + A; telhado(g, 0, y3, 0, W, D, { cor: '#34373a', escuro: true, equip: false });
  for (let i = 0; i < 3; i++) placas(g, -W / 2 + 4.6, W / 2 - 1.4, y3 + 0.3, -D / 2 + 1.8 + i * 2.2);
  add(g, box(3.4, 2.6, 3, 0.04), mat('#3f4245', 0.8), -W / 2 + 2.4, y3 + 1.6, -D / 2 + 2.2); maquina(g, 6, y3 + 0.3, 1.5); maquina(g, 8.5, y3 + 0.3, 1.5);
  sign(g, -8.6, y3 + 0.45, D / 2 - 1.4, 0, 4.7);
  // guindaste no canteiro ao lado
  const amarelo = mat('#e3b23c', 0.55), trelica = new THREE.MeshStandardMaterial({ color: '#e3b23c', roughness: 0.55, side: THREE.DoubleSide, alphaTest: 0.5, map: canvasTexture(64, 256, (c, w, hh) => { c.strokeStyle = '#fff'; c.lineWidth = 7; c.strokeRect(3, 3, w - 6, hh - 6); for (let y = 0; y < hh; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 64); c.moveTo(w, y); c.lineTo(0, y + 64); c.stroke(); } }) });
  trelica.map.wrapT = THREE.RepeatWrapping; trelica.map.repeat.y = 12;
  const gx = -W / 2 - 5, gz = 1, HG = 34;
  add(g, box(3, 0.8, 3, 0.05), mat('#9c978f', 0.9), gx, 0.4, gz); add(g, new THREE.BoxGeometry(1.2, HG, 1.2), trelica, gx, HG / 2, gz);
  const giro = group(g, gx, HG, gz);
  add(giro, box(1.6, 1.2, 1.6, 0.1), amarelo, 0, 0.5, 0); add(giro, box(1.1, 1.0, 1.2, 0.08), mat('#f3f1ec', 0.5), 1.2, 0.2, 0.6);
  const lanca = trelica.clone(); lanca.map = trelica.map.clone(); lanca.map.repeat.set(1, 7); lanca.map.wrapT = THREE.RepeatWrapping; lanca.map.needsUpdate = true;
  add(giro, new THREE.BoxGeometry(0.9, 0.9, 26), lanca, 0, 1.3, 11.5); add(giro, new THREE.BoxGeometry(0.9, 0.9, 8), lanca, 0, 1.3, -4);
  add(giro, box(1.8, 1.4, 1.8, 0.05), mat('#7d7a74', 0.9), 0, 0.7, -6.6); add(giro, new THREE.ConeGeometry(0.7, 4, 4), lanca, 0, 3.6, 0, 0, PI / 4);
  const carro = group(giro, 0, 0.7, 17), cabo = add(carro, cyl(0.04, 0.04, 1, 4), mat('#2a2c2e'), 0, 0, 0); cabo.castShadow = false;
  const gancho = group(carro, 0, -12, 0); add(gancho, box(0.5, 0.4, 0.5, 0.04), amarelo, 0, 0, 0); add(gancho, box(2.4, 0.5, 1.0, 0.02), mat('#c79a5b', 0.8), 0, -0.7, 0);
  giro.rotation.y = 0.8;
  const alvo = add(g, new THREE.BoxGeometry(W + 4, 17, D + 4), new THREE.MeshBasicMaterial({ visible: false }), 0, 8.5, 0); alvo.userData.id = 'sede'; alvo.castShadow = alvo.receiveShadow = false;
  K.peg.push([-3, -3, W, D]);
  return { giro, carro, gancho, cabo, alvo, topo: MEIO + y3 };
}

/** o campus da sede: praça com chafariz e bandeiras, canteiro de obra, estacionamento e jardim */
function campus(s, vivos) {
  K.pinta.push((g) => {
    P.pavimento(g, -16, 7.6, 21.5, 21.8); P.caminho(g, [[-16, 15], [-22, 15]], 2.4, COR.pavimento); P.caminho(g, [[4, 21], [4, 24]], 4, COR.pavimento);
    g.fillStyle = '#c4b9a6'; g.beginPath(); g.arc(12, 14.5, 4.2, 0, 7); g.fill();
    P.ret(g, -22.4, -12.5, -14.6, 6.5, '#b9ab93'); g.strokeStyle = 'rgba(90,74,52,0.25)'; g.lineWidth = 0.3; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(-22 + i, -12); g.lineTo(-15 + i * 0.4, 6); g.stroke(); }
    P.caminho(g, [[9.5, 3], [15, -2], [21, -4]], 1.8);
  });
  K.bloq.push([-16, 7.6, 21.5, 21.8], [-22.4, -12.5, -14.6, 6.5]);
  estacionamento(-17, -22.3, 21, -14.6, 0.75);
  // chafariz
  add(s, cyl(3.6, 3.8, 0.55, 40), mat('#d8d2c6', 0.8), 12, MEIO + 0.27, 14.5);
  const agua = add(s, cyl(3.25, 3.25, 0.06, 40), AGUA(), 12, MEIO + 0.57, 14.5); vivos.add(agua);
  const jatos = [];
  for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2, j = add(s, new THREE.ConeGeometry(0.07, 1.8, 10), new THREE.MeshStandardMaterial({ color: '#f2fbff', transparent: true, opacity: 0.55, roughness: 0.05, depthWrite: false }), 12 + Math.cos(a) * (i ? 1.6 : 0), MEIO + 1.3, 14.5 + Math.sin(a) * (i ? 1.6 : 0)); j.castShadow = false; jatos.push(j); vivos.add(j); if (!i) j.scale.set(1.6, 1.8, 1.6); }
  // bandeiras
  const bandeiras = [];
  ['#34373a', C.mostarda, '#eceae5'].forEach((cor, i) => {
    const x = -13.5 + i * 2.6; add(s, cyl(0.07, 0.07, 9, 8), mat('#d6d3cc', 0.4, 0.6), x, MEIO + 4.5, 19.8);
    const geo = new THREE.PlaneGeometry(2.6, 1.6, 10, 1); geo.translate(1.3, 0, 0);
    const f = add(s, geo, new THREE.MeshStandardMaterial({ color: cor, roughness: 0.8, side: THREE.DoubleSide }), x + 0.07, MEIO + 8.0, 19.8); f.castShadow = false; bandeiras.push(f); vivos.add(f);
  });
  for (const [x, z] of [[-13, 10], [20, 9], [20, 20.5], [-4, 21]]) { add(s, box(1.8, 0.5, 1.8, 0.05), mat('#cfc8bb', 0.85), x, MEIO + 0.25, z); K.arv.push([x, z, 0.75, 0, MEIO + 0.5]); }
  for (const [x, z] of [[-9, 12], [-6, 12], [17, 18]]) add(s, box(1.8, 0.45, 0.6, 0.05), mat('#8a6a4a', 0.8), x, MEIO + 0.23, z);
  // canteiro de obra: contêineres, cerca, material
  for (const [x, y, z, c] of [[-19.5, 0, 3.5, '#eceae5'], [-19.5, 2.7, 3.5, '#4a78b8'], [-19.5, 0, -0.5, '#eceae5']]) add(s, box(6, 2.6, 2.6, 0.04), mat(c, 0.7), x, MEIO + y + 1.3, z, 0, PI / 2);
  for (const [x, z, w, d, a, c] of [[-17, -9, 2.6, 1.4, 0.9, '#b5b0a7'], [-20.5, -9.5, 2, 2, 0.6, '#c9a46c'], [-17.5, -5, 3, 1, 0.5, '#9ca2a6']]) add(s, box(w, a, d, 0.03), mat(c, 0.9), x, MEIO + a / 2, z);
  for (let z = -12.5; z < 6.5; z += 2.4) add(s, box(0.06, 1.8, 2.3, 0), mat('#dcdad4', 0.6), -14.6, MEIO + 0.9, z + 1.2);
  for (const [x, z] of [[-18, -6.8], [-16.4, -3], [-21, -3.5]]) K.parados.push([x, z, 0, MEIO, 1]);
  for (let i = 0; i < 9; i++) K.parados.push([-12 + K.r() * 30, 10 + K.r() * 10, 0, MEIO]);
  arvoresEm(15.5, -5, 7, 5, 1); arvoresEm(-18, 18, 3, 2, 0.9); K.arv.push([20.5, -11, 1, 1], [21, 4, 0.9, 0]);
  return { jatos, bandeiras, agua };
}
let _agua = null;
const AGUA = () => _agua ??= new THREE.MeshStandardMaterial({ color: '#3f9fc2', emissive: '#0c2f3d', roughness: 0.06, metalness: 0.1, envMapIntensity: 1.4 });

// ---------- clientes: cada um com seu prédio e seu letreiro de volume ----------
const CLIENTES = {
  aurora(s, p) {
    const b = predio(s, 45, 17.5, 12, 9, { andares: 2, tipo: 'grade', cor: '#efe3cf', extra: '#7b4026', terreo: 'loja', corTerreo: p.cor, banda: '#e4d4b8', solar: 0 });
    const toldo = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, map: canvasTexture(256, 32, (c, w, hh) => { for (let i = 0; i < w; i += 32) { c.fillStyle = (i / 32) % 2 ? '#fbf4e6' : p.cor; c.fillRect(i, 0, 32, hh); } }) });
    add(s, new THREE.PlaneGeometry(11.5, 2.4), toldo, 45, MEIO + 3.4, 23.1, -0.95);
    K.pinta.push((g) => P.pavimento(g, 38.8, 22.4, 51.5, 31, '#d8c7ad')); K.bloq.push([38.8, 22.4, 51.5, 31]);
    for (let i = 0; i < 6; i++) {
      const tx = 40.8 + (i % 3) * 4.3, tz = 25.6 + Math.floor(i / 3) * 3.6;
      add(s, cyl(0.55, 0.55, 0.06, 16), mat('#f3f1ec', 0.6), tx, MEIO + 0.75, tz); add(s, cyl(0.05, 0.05, 2.4, 6), mat('#2a2c2e'), tx, MEIO + 1.2, tz);
      add(s, new THREE.ConeGeometry(1.25, 0.55, 10), mat(i % 2 ? p.cor : '#f3ead8', 0.85), tx, MEIO + 2.45, tz);
      K.parados.push([tx - 0.9, tz, 1, MEIO], [tx + 0.9, tz, 1, MEIO]);
    }
    K.arv.push([55, 19, 1, 0], [55, 27, 0.9, 0], [40, 9.5, 0.9, 0]);
    letras(s, 'Aurora', p.cor, 45, b.topo - 0.25, 21.3, 0, 2.2);
    return new V3(45, b.topo + 4.6, 18);
  },
  mare(s, p) {
    const b = predio(s, 47, 37.5, 18, 6.4, { andares: 3, tipo: 'varanda', cor: '#f4f2ed', extra: p.cor, terreo: null, solar: 0, teto: '#f4f2ed' });
    predio(s, 41, 47.5, 6, 13, { andares: 2, tipo: 'varanda', cor: '#f4f2ed', extra: p.cor, terreo: null, solar: 0, equip: false });
    K.pinta.push((g) => { P.ret(g, 45.5, 42.5, 57.6, 55, '#c9a575'); g.strokeStyle = 'rgba(80,56,30,0.25)'; g.lineWidth = 0.06; g.beginPath(); for (let x = 45.5; x < 57.6; x += 0.5) { g.moveTo(x, 42.5); g.lineTo(x, 55); } g.stroke(); P.ret(g, 47, 44.2, 56, 53.4, '#e9f3f4'); });
    K.bloq.push([45.5, 42.5, 57.6, 55]);
    const piscina = add(s, new THREE.PlaneGeometry(8.4, 8.6), AGUA(), 51.5, MEIO + 0.03, 48.8, -PI / 2); piscina.castShadow = false;
    for (let i = 0; i < 6; i++) { const x = 47.6 + i * 1.6; add(s, box(0.7, 0.28, 1.9, 0.05), mat('#f3f1ec', 0.6), x, MEIO + 0.25, 43.4); if (i % 2) K.parados.push([x, 43.4, 1, MEIO - 0.2]); }
    for (const x of [48.4, 52.4, 56.4]) { add(s, cyl(0.05, 0.05, 2.4, 6), mat('#2a2c2e'), x + 0.8, MEIO + 1.2, 43.6); add(s, new THREE.ConeGeometry(1.3, 0.5, 10), mat(x === 52.4 ? p.cor : '#f3f1ec', 0.85), x + 0.8, MEIO + 2.45, 43.6); }
    for (const [x, z] of [[45.2, 56.4], [57.2, 41], [57.2, 56], [39, 56.5], [44.2, 41.8]]) palmeira(s, x, z, 6 + K.r() * 2);
    K.parados.push([46.5, 50, 0, MEIO], [57, 49, 0, MEIO], [49, 54.6, 0, MEIO]);
    letras(s, 'Maré Alta', p.cor, 47, b.topo - 0.25, 40.0, 0, 2.0);
    return new V3(47, b.topo + 4.4, 37.5);
  },
  vidaleve(s, p) {
    const b = predio(s, -45, 19, 14, 9, { andares: 4, tipo: 'fita', cor: '#f4f3ef', extra: '#e8f0ee', banda: p.cor, terreo: 'loja', corTerreo: '#2f5f59' });
    predio(s, -54.5, 26, 7, 12, { andares: 2, tipo: 'fita', cor: '#f4f3ef', extra: '#e8f0ee', banda: p.cor, terreo: 'loja', corTerreo: '#2f5f59', solar: 0 });
    estacionamento(-50.5, 8.2, -38.5, 13.6, 0.8);
    K.pinta.push((g) => { P.caminho(g, [[-44, 24], [-44, 31.5]], 2.4); P.caminho(g, [[-50, 28], [-38.5, 28]], 1.6); for (const [x, z] of [[-48, 26.2], [-40, 26.2], [-48, 30.2], [-40, 30.2]]) { g.fillStyle = '#d98fa2'; g.beginPath(); g.ellipse(x, z, 2.2, 0.9, 0, 0, 7); g.fill(); } });
    arvoresEm(-41, 30, 2, 1, 0.9); K.arv.push([-49.5, 31, 0.9, 0], [-38.8, 24.6, 0.8, 0]);
    K.parados.push([-44, 25.5, 0, MEIO], [-43.3, 25.8, 0, MEIO], [-46, 29, 1, MEIO]);
    letras(s, 'Vida Leve', p.cor, -45, b.topo - 0.25, 22.8, 0, 1.9);
    return new V3(-45, b.topo + 4.4, 19);
  },
  raiz(s, p) {
    const vidro = new THREE.MeshStandardMaterial({ color: '#e6f3ec', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide });
    for (const cx of [-54, -44]) {
      const g = group(s, cx, MEIO, 42), w = 8, d = 12, a = 3;
      add(g, new THREE.BoxGeometry(w, a, d), vidro, 0, a / 2, 0).castShadow = false;
      const tri = new THREE.Shape([new V2(-w / 2, 0), new V2(w / 2, 0), new V2(0, 2.2)]);
      add(g, new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), vidro, 0, a, 0).castShadow = false;
      const aro = mat('#f3f1ec', 0.5); add(g, box(0.12, 0.12, d, 0), aro, 0, a + 2.2, 0);
      for (let z = -d / 2; z <= d / 2 + 0.01; z += d / 4) { add(g, box(w, 0.1, 0.1, 0), aro, 0, a, z); add(g, box(0.1, a, 0.1, 0), aro, -w / 2, a / 2, z); add(g, box(0.1, a, 0.1, 0), aro, w / 2, a / 2, z); }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) K.arv.push([cx - 2.6 + i * 2.6, 42 - 4.4 + j * 2.2, 0.55, 2]);
      K.peg.push([cx, 42, w, d]);
    }
    K.pinta.push((g) => { const cores = ['#e0577f', '#eeb02f', '#f3f1ec', '#8a6fc4', '#e8875b']; for (let i = 0; i < 6; i++) { g.fillStyle = '#7a5a3c'; g.fillRect(-57.5, 51.6 + i * 1.05, 18.5, 0.75); g.fillStyle = cores[i % cores.length]; for (let x = -57.2; x < -39.3; x += 0.55) { g.beginPath(); g.arc(x, 51.98 + i * 1.05, 0.22, 0, 7); g.fill(); } } P.caminho(g, [[-49, 48.5], [-49, 51]], 2); });
    K.bloq.push([-57.6, 51.4, -38.8, 58]);
    K.parados.push([-50.5, 50, 0, MEIO], [-46, 57.8, 0, MEIO]);
    letras(s, 'Raiz', p.cor, -42.5, MEIO, 49.6, 0, 2.6);
    return new V3(-49, 10, 42);
  },
  pulso(s, p) {
    const b = predio(s, 47, -22, 18, 14, { andares: 1, tipo: 'escuro', cor: '#2a3034', terreo: 'loja', corTerreo: '#23282c', banda: p.cor, equip: false, solar: 0, teto: '#3a3d40' });
    const pista = canvasTexture(512, 400, (c, w, hh) => {
      c.fillStyle = '#5d8f58'; c.fillRect(0, 0, w, hh); c.fillStyle = '#b8473f'; c.beginPath(); c.roundRect(14, 14, w - 28, hh - 28, 150); c.fill();
      c.fillStyle = '#5d8f58'; c.beginPath(); c.roundRect(78, 78, w - 156, hh - 156, 90); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2;
      for (let k = 1; k < 4; k++) { const o = 14 + k * 16; c.beginPath(); c.roundRect(o, o, w - o * 2, hh - o * 2, 150 - k * 15); c.stroke(); }
    });
    add(s, new THREE.PlaneGeometry(16.6, 12.6), new THREE.MeshStandardMaterial({ map: pista, roughness: 0.9 }), 47, b.topo + 0.02, -22, -PI / 2).castShadow = false;
    const volta = []; for (let i = 0; i < 64; i++) { const a = (i / 64) * PI * 2; volta.push(new V2(47 + Math.cos(a) * 7.2, -22 + Math.sin(a) * 5.2)); }
    K.lacos.push({ tr: trajeto(volta, b.topo), n: 5, rapido: true });
    K.pinta.push((g) => P.caminho(g, [[47, -14.6], [47, -8.4]], 3));
    letras(s, 'Pulso', p.cor, 47, MEIO, -11.3, 0, 2.6);
    K.arv.push([39.5, -10, 0.9, 0], [55, -10, 0.9, 0], [56, -33, 1, 0]);
    return new V3(47, b.topo + 4.8, -22);
  },
  pagina(s, p) {
    const b = predio(s, 47, -45, 16, 12, { andares: 3, tipo: 'tijolo', cor: '#b0624a', terreo: 'loja', corTerreo: p.cor, banda: '#e5dccd', solar: 0, equip: false, teto: '#e5dccd' });
    add(s, box(10, 0.3, 6, 0.05), mat('#86ab6a', 0.95), 49, b.topo - 0.05, -46);
    for (let i = 0; i < 3; i++) { add(s, cyl(0.05, 0.05, 2.2, 6), mat('#2a2c2e'), 46 + i * 2.6, b.topo + 1.0, -44); add(s, new THREE.ConeGeometry(1.1, 0.45, 10), mat(i % 2 ? p.cor : '#f3ead8', 0.85), 46 + i * 2.6, b.topo + 2.1, -44); K.parados.push([45.2 + i * 2.6, -44.5, 1, b.topo - 0.3]); }
    K.arv.push([41, -48, 0.5, 2, b.topo], [53, -48, 0.5, 2, b.topo], [41, -42, 0.5, 2, b.topo]);
    K.pinta.push((g) => P.pavimento(g, 39, -38.6, 55.5, -34.6)); K.bloq.push([39, -38.6, 55.5, -34.6]);
    for (const x of [42, 47, 52]) add(s, box(1.8, 0.45, 0.6, 0.05), mat('#8a6a4a', 0.8), x, MEIO + 0.23, -35.6);
    K.parados.push([44, -36.5, 0, MEIO], [50, -36, 0, MEIO], [47, -35.6, 1, MEIO]);
    estacionamento(39, -58.3, 57.5, -52.6, 0.6);
    letras(s, 'Página Um', p.cor, 47, b.topo - 0.25, -39.4, 0, 1.9);
    return new V3(47, b.topo + 4.4, -45);
  },
  horizonte(s, p) {
    const pod = predio(s, -48, -47, 18, 18, { andares: 1, tipo: 'cortina', cor: '#2f4459', terreo: 'loja', corTerreo: '#2b3540', solar: 0, equip: false });
    const t1 = predio(s, -49, -48.5, 12, 12, { y0: pod.topo - MEIO - 0.3, andares: 9, tipo: 'cortina', cor: p.cor, terreo: null, equip: false });
    const t2 = predio(s, -49.6, -49.2, 8.4, 8.4, { y0: t1.topo - MEIO - 0.3, andares: 4, tipo: 'cortina', cor: '#4d6f92', terreo: null, solar: 0 });
    add(s, cyl(0.12, 0.2, 7, 8), mat('#d6d3cc', 0.4, 0.6), -51.5, t2.topo + 3.5, -51);
    K.pinta.push((g) => P.pavimento(g, -57.5, -37.9, -38.8, -35.5)); K.bloq.push([-57.5, -37.9, -38.8, -35.5]);
    K.parados.push([-50, -36.5, 0, MEIO], [-45, -36.8, 0, MEIO]);
    letras(s, 'Horizonte', p.cor, -48, pod.topo - 0.25, -38.5, 0, 2.0);
    return new V3(-49.6, t2.topo + 9, -49.2);
  },
};

// ---------- recheio: o que dá densidade e harmonia ao bairro ----------
function parque(s) {
  // lago orgânico, caminhos, quiosque e um bosque
  const lago = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * PI * 2, r = 7.5 + Math.sin(a * 3) * 1.4 + Math.cos(a * 2) * 0.9; lago.push(new V2(22 + Math.cos(a) * r * 1.25, 47.5 + Math.sin(a) * r * 0.85)); }
  K.pinta.push((g) => {
    P.caminho(g, [[8, 40], [14, 42], [22, 39], [31, 41], [36, 46]], 2.2); P.caminho(g, [[12, 56], [17, 54], [27, 56.5], [34, 54]], 2.2); P.caminho(g, [[14, 42], [12, 48], [12, 56]], 2);
    g.lineJoin = 'round'; g.strokeStyle = '#cdbd9c'; g.lineWidth = 2.2; g.beginPath(); lago.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.stroke(); P.poly(g, lago, '#4aa6c6');
  });
  const forma = new THREE.Shape(lago.map((p) => new V2(p.x, -p.y))), m = add(s, new THREE.ShapeGeometry(forma), AGUA(), 0, MEIO + 0.03, 0, -PI / 2); m.castShadow = false;
  add(s, cyl(1.8, 1.8, 2.6, 10), mat('#f3f1ec', 0.7), 10.5, MEIO + 1.3, 46); add(s, new THREE.ConeGeometry(2.6, 1.4, 10), mat('#c4663f', 0.8), 10.5, MEIO + 3.3, 46);
  const volta = deslocar(reamostrar(ccw(lago), 0.8), -1.6); K.lacos.push({ tr: trajeto(volta, MEIO), n: 6 });
  K.parados.push([10.5, 49, 0, MEIO], [11.5, 49.2, 0, MEIO], [30, 52, 1, MEIO], [16, 52.5, 0, MEIO]);
  arvoresEm(33, 55, 6, 3.4, 1); arvoresEm(31, 41, 4, 2.4, 1); arvoresEm(8.6, 52, 3, 1.6, 0.9, 1); arvoresEm(20, 57, 4, 2.5, 0.8); arvoresEm(26, 40, 3, 1.4, 0.9, 1);
}
function escola(s) {
  predio(s, -28, 44, 16, 8, { andares: 2, tipo: 'grade', cor: '#ead9b8', extra: '#f4f2ee', banda: '#d1834f', terreo: 'loja', corTerreo: '#d1834f', solar: 1 });
  K.pinta.push((g) => {
    P.ret(g, -19.5, 39.2, -10.2, 52.6, '#4f8f9a'); P.ret(g, -18.6, 40.1, -11.1, 51.7, '#5a9ca8'); g.strokeStyle = '#f4f2ee'; g.lineWidth = 0.12; g.strokeRect(-18.6, 40.1, 7.5, 11.6);
    g.beginPath(); g.moveTo(-18.6, 45.9); g.lineTo(-11.1, 45.9); g.stroke(); g.beginPath(); g.arc(-14.85, 45.9, 1.6, 0, 7); g.stroke();
    P.ret(g, -36.5, 50, -21, 57.5, '#cfb98f'); P.caminho(g, [[-28, 48.4], [-28, 50]], 2);
  });
  K.bloq.push([-19.5, 39.2, -10.2, 52.6], [-36.5, 50, -21, 57.5]);
  for (let i = 0; i < 6; i++) K.parados.push([-34 + K.r() * 11, 51 + K.r() * 5.5, 0, MEIO]);
  for (let i = 0; i < 4; i++) K.parados.push([-17.5 + K.r() * 5.5, 41 + K.r() * 10, 0, MEIO]);
  arvoresEm(-24, 54, 3, 2.5, 0.9); K.arv.push([-35, 40, 1, 0], [-9, 39, 0.9, 1]);
}
function escritorios(s) {
  predio(s, 16, -48, 14, 13, { andares: 5, tipo: 'fita', cor: '#e9e8e4', extra: '#d7dcdd', terreo: 'loja', solar: 0.8 });
  predio(s, 30.5, -50, 9.5, 12, { andares: 3, tipo: 'cortina', cor: '#5e7c84', terreo: 'loja', corTerreo: '#33444a', solar: 1 });
  K.pinta.push((g) => P.pavimento(g, 9, -40.8, 36.5, -38.3)); K.bloq.push([9, -40.8, 36.5, -38.3]);
  for (let i = 0; i < 5; i++) K.parados.push([10 + K.r() * 25, -39.5 + K.r(), 0, MEIO]);
  arvoresEm(23, -56, 2, 1, 0.9); K.arv.push([9.6, -38.6, 0.9, 0], [36, -56.6, 0.9, 1]);
}
function garagem(s) {
  // edifício-garagem: lajes abertas com carros dentro
  const g = group(s, -48, MEIO, -22), w = 18, d = 16, concreto = mat('#cfcbc3', 0.9);
  for (let k = 0; k < 4; k++) {
    const y = k * 3.1; add(g, box(w, 0.35, d, 0), concreto, 0, y + 0.17, 0);
    if (k) { add(g, box(w, 0.9, 0.2, 0), concreto, 0, y + 0.8, d / 2 - 0.1); add(g, box(w, 0.9, 0.2, 0), concreto, 0, y + 0.8, -d / 2 + 0.1); add(g, box(0.2, 0.9, d, 0), concreto, w / 2 - 0.1, y + 0.8, 0); }
    if (k < 3) for (const x of [-w / 2 + 0.4, -w / 6, w / 6, w / 2 - 0.4]) for (const z of [-d / 2 + 0.4, d / 2 - 0.4]) add(g, box(0.45, 3.1, 0.45, 0), concreto, x, y + 1.55, z);
    if (k) for (let x = -w / 2 + 1.8; x < w / 2 - 1.5; x += 2.5) for (const z of [-d / 2 + 3, d / 2 - 3]) if (K.r() < 0.7) K.estac.push([-48 + x, MEIO + y + 0.35, -22 + z, z > 0 ? PI : 0]);
  }
  add(g, box(3.2, 0.3, 12, 0), concreto, -w / 2 - 1.6, 1.6, 0, -0.27, 0, 0);
  add(g, box(4, 1.2, 3, 0.03), mat(C.mostarda, 0.6), w / 2 - 2.5, 9.3 + 1.2, 0);
  K.peg.push([-48, -22, w + 3, d]);
  K.arv.push([-39.5, -10, 0.9, 0], [-56, -10.5, 0.9, 0], [-39, -32.5, 0.9, 1]);
}
function apartamentos(s) {
  predio(s, -28.5, -48.5, 12, 10, { andares: 7, tipo: 'varanda', cor: '#ece3d2', extra: '#7c8c8f', terreo: 'loja', corTerreo: '#5d5248', solar: 0.6 });
  predio(s, -15.5, -48, 8.5, 12, { andares: 5, tipo: 'varanda', cor: '#dcdfe0', extra: '#6f8796', terreo: 'loja', corTerreo: '#4a5358', solar: 0.6 });
  K.pinta.push((g) => { P.caminho(g, [[-28.5, -43.4], [-28.5, -38.5]], 2); P.caminho(g, [[-15.5, -41.8], [-15.5, -38.5]], 2); });
  arvoresEm(-22, -56, 3, 2.2, 0.9); K.arv.push([-35.6, -40, 1, 0], [-9.5, -40, 0.9, 0]);
  K.parados.push([-27, -40, 0, MEIO], [-22, -39.5, 0, MEIO]);
}
/** a faixa de lotes entre o anel de fora e a borda: casas na frente, prédios médios dos lados, torres ao fundo */
function faixaDeLotes(s, x0, z0, x1, z1, perfil) {
  const ao = x1 - x0 >= z1 - z0, L = ao ? x1 - x0 : z1 - z0, larg = ao ? z1 - z0 : x1 - x0, r = K.r;
  for (let t = 1; t < L - 6;) {
    const passo = perfil === 'casas' ? 11 : 15 + r() * 6, c = t + passo / 2, cx = ao ? x0 + c : (x0 + x1) / 2, cz = ao ? (z0 + z1) / 2 : z0 + c;
    t += passo; if (pertoDe(cx, cz, ROTULAS, 18) || Math.max(Math.abs(cx), Math.abs(cz)) > H - 4) continue;
    const w = ao ? passo - 3 : larg - 3, d = ao ? larg - 3 : passo - 3, sorte = r();
    if (perfil === 'casas') { if (sorte < 0.82) { casa(s, cx, cz, ao ? 0 : PI / 2, ['#efe7da', '#e4ddd0', '#f2efe8', '#e8d9c4', '#dfe3e2'][Math.floor(r() * 5)], ['#a85a3e', '#6f6a66', '#8a4f3a', '#4f5458'][Math.floor(r() * 4)]); K.arv.push([cx + (ao ? 4.2 : 3.5), cz + (ao ? 3.5 : 4.2), 0.7, r() < 0.3 ? 1 : 0]); } else arvoresEm(cx, cz, 4, 3, 0.9); continue; }
    if (sorte < 0.12) { arvoresEm(cx, cz, 5, 4, 1); continue; }
    if (sorte < 0.22 && perfil === 'medio') { estacionamento(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, 0.6); continue; }
    const alto = perfil === 'alto';
    recheio(s, cx, cz, Math.min(w, 18), Math.min(d, 16), alto ? 6 + Math.floor(r() * 9) : 2 + Math.floor(r() * 4), alto, true);
  }
}
/** um prédio de recheio com variedade: tipo, cor e, às vezes, um volume recuado por cima */
const TONS = { cortina: ['#5e7c84', '#3c5b7c', '#6d7f8c', '#4f6b5e'], fita: ['#e9e8e4', '#dedfdc', '#efe9df', '#e6ddd0'], grade: ['#e8dcc6', '#dcd3c4', '#efe3cf', '#d9c3a5', '#c98f6b'], galpao: ['#d9d6cf', '#c9cfd2', '#b9c3bd'], varanda: ['#ece3d2', '#dcdfe0', '#e7d3c2'], tijolo: ['#b0624a', '#9c5a45', '#b9735a'] };
function recheio(s, x, z, w, d, andares, alto, equip) {
  const r = K.r, tipos = alto ? ['cortina', 'fita', 'fita', 'grade'] : ['fita', 'grade', 'galpao', 'varanda', 'tijolo'], tipo = tipos[Math.floor(r() * tipos.length)], cor = TONS[tipo][Math.floor(r() * TONS[tipo].length)];
  const galpao = tipo === 'galpao', faixa = r() < 0.35 ? ['#c4663f', '#2f8f86', '#4a78b8', '#34373a', '#d1a03f'][Math.floor(r() * 5)] : undefined;
  const recuo = !galpao && andares >= 4 && w > 9 && d > 9 && r() < 0.5, baixo = recuo ? Math.ceil(andares * 0.55) : andares;
  const b = predio(s, x, z, w, d, { andares: galpao ? 2 : baixo, tipo, cor, terreo: galpao ? null : 'loja', corTerreo: ['#3b4246', '#5d5248', '#2f3e44'][Math.floor(r() * 3)], banda: faixa, solar: galpao ? 1 : 0.5, equip: equip && !recuo });
  if (recuo) predio(s, x - w * 0.08, z - d * 0.08, w * 0.68, d * 0.68, { y0: b.topo - MEIO - 0.3, andares: andares - baixo, tipo: tipo === 'cortina' || r() < 0.5 ? tipo : 'cortina', cor: tipo === 'cortina' ? cor : TONS.cortina[Math.floor(r() * 4)], terreo: null, solar: 0.6, equip });
}
/** além do núcleo: quarteirões genéricos que somem na névoa */
function arredores(s, leve) {
  const linhas = [-235, -189, -143, -97, -46, 0, 46, 97, 143, 189, 235], lotes = [], r = K.r;
  for (let i = 0; i < linhas.length - 1; i++) for (let j = 0; j < linhas.length - 1; j++) {
    const x0 = linhas[i] + h, x1 = linhas[i + 1] - h, z0 = linhas[j] + h, z1 = linhas[j + 1] - h;
    if (linhas[i] >= -97 && linhas[i + 1] <= 97 && linhas[j] >= -97 && linhas[j + 1] <= 97) continue;
    lotes.push([x0, z0, x1, z1]);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, longe = Math.hypot(cx, cz); if (leve && longe > 200) continue;
    const fundo = -(cx + cz) / 2, perfil = fundo > 60 ? 'alto' : fundo < -60 ? 'casas' : 'medio';
    const sx = (x1 - x0 - CALCADA * 2) / 2, sz = (z1 - z0 - CALCADA * 2) / 2;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const px = x0 + CALCADA + sx * (a + 0.5), pz = z0 + CALCADA + sz * (b + 0.5), sorte = r();
      if (sorte < 0.18) { arvoresEm(px, pz, 5, sx * 0.4, 1.1); continue; }
      if (perfil === 'casas') { for (const [ox, oz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) if (r() < 0.8) casa(s, px + ox * sx, pz + oz * sz, r() < 0.5 ? 0 : PI / 2, ['#efe7da', '#e4ddd0', '#f2efe8', '#e8d9c4'][Math.floor(r() * 4)], ['#a85a3e', '#6f6a66', '#8a4f3a'][Math.floor(r() * 3)]); arvoresEm(px, pz, 2, sx * 0.3, 0.8); continue; }
      const alto = perfil === 'alto';
      recheio(s, px, pz, sx * (0.7 + r() * 0.2), sz * (0.7 + r() * 0.2), alto ? 6 + Math.floor(r() * 10) : 2 + Math.floor(r() * 4), alto, longe < 170);
    }
  }
  return lotes;
}

// ---------- veículos e pessoas ----------
function pecas(lista) {
  return mergeGeometries(lista.map(([geo, cor]) => {
    const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(cor), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  }));
}
const rodas = (dx, z1, z2, r = 0.36) => [dx, -dx].flatMap((x) => [z1, z2].map((z) => [cyl(r, r, 0.3, 12).rotateZ(PI / 2).translate(x, r, z), '#141516']));
const CARRO = () => pecas([[box(1.8, 0.62, 4.3, 0.22).translate(0, 0.66, 0), '#ffffff'], [box(1.62, 0.58, 2.3, 0.2).translate(0, 1.2, -0.25), '#232a30'], [box(1.5, 0.08, 1.9, 0.03).translate(0, 1.5, -0.25), '#ffffff'], ...rodas(0.84, 1.35, -1.35)]);
const ONIBUS = () => pecas([[box(2.5, 2.7, 11, 0.3).translate(0, 1.75, 0), '#f4f2ee'], [box(2.54, 0.95, 10.2, 0.05).translate(0, 2.3, -0.2), '#232a30'], [box(2.54, 0.35, 11.02, 0.02).translate(0, 1.15, 0), '#2f8f86'], ...rodas(1.1, 3.6, -3.6, 0.5)]);
const VAN = () => pecas([[box(2.0, 2.0, 5.2, 0.25).translate(0, 1.35, 0), '#f4f2ee'], [box(1.9, 0.7, 0.2, 0.05).translate(0, 1.85, 2.5), '#232a30'], [box(2.04, 0.32, 3.6, 0.02).translate(0, 1.3, -0.6), C.mostarda], ...rodas(0.92, 1.7, -1.7, 0.4)]);
const PALETA = ['#f2f2f0', '#d9dbdc', '#a3a8ab', '#2b2e31', '#3c4f6b', '#9b2f35', '#c8b89a', '#5b6b5a', '#f2f2f0', '#2b2e31'].map((c) => new THREE.Color(c));

// ---------- a cidade ----------
export function createCidade({ environment }) {
  const leve = innerWidth < 760 || matchMedia('(pointer: coarse)').matches;
  K = { r: rng(77), arv: [], pinta: [], peg: [], bloq: [], parados: [], estac: [], lacos: [] };
  const scene = new THREE.Scene(), fundo = new THREE.Color(C.fundo); scene.background = fundo; scene.environment = environment; scene.environmentIntensity = 0.55;
  scene.fog = new THREE.Fog(fundo, 300, 600);
  const sol = new THREE.DirectionalLight('#fff0da', 2.6); sol.position.set(-120, 160, 80); sol.castShadow = true; sol.shadow.mapSize.setScalar(leve ? 2048 : 4096);
  Object.assign(sol.shadow.camera, { left: -125, right: 125, top: 125, bottom: -125, near: 40, far: 420 }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.06; sol.shadow.autoUpdate = false; sol.shadow.needsUpdate = true;
  scene.add(sol, new THREE.HemisphereLight('#e8f0f3', '#857661', 0.9));
  const s = new THREE.Group(), vivos = new Set(); scene.add(s);

  // lotes: o campus, os quatro quadrantes entre os anéis, as faixas até a borda e as ilhas das rotatórias
  const lotes = [{ poly: ccw(reamostrar(quadrado(ANEL - h, ANEL_R - h), 0.6)) }];
  const loteL = (sx, sz, a, ra, b, rb, rc) => { const Q = [[a, h, rc], [b, h, rb ? rc : 0], [b, b, rb], [h, b, rb ? rc : 0], [h, a, rc], [a, a, ra]]; return ccw(afastar(reamostrar(filete(Q.map(([x, z]) => new V2(x * sx, z * sz)), Q.map((q) => q[2])), 0.6))); };
  for (const [sx, sz] of QUADRANTES) lotes.push({ poly: loteL(sx, sz, ANEL + h, ANEL_R + h, FORA - h, FORA_R - h, 3) }, { poly: loteL(sx, sz, FORA + h, FORA_R + h, H, 0, 3) });
  for (const c of ROTULAS) lotes.push({ poly: ccw(Array.from({ length: 48 }, (_, i) => new V2(c.x + Math.cos((i / 48) * PI * 2) * 5.6, c.y + Math.sin((i / 48) * PI * 2) * 5.6))), ilha: true });

  // sede e clientes
  const { giro, carro: trole, gancho, cabo, alvo, topo } = sede(s), praca = campus(s, vivos);
  const marcos = [{ id: 'sede', nome: 'off.ice', sub: 'sede', at: new V3(-3, topo + 9, -3) }, { id: 's-igaming', nome: 'Operação iGaming', sub: 'em obra', at: new V3(5, 7.2, 9.5) }];
  const portas = {};
  PROJETOS.forEach((p, i) => { const at = CLIENTES[p.id](s, p); portas[i] = at; marcos.push({ id: p.id, i, nome: p.nome, at }); });
  parque(s); escola(s); escritorios(s); garagem(s); apartamentos(s);
  // faixas até a borda
  const f0 = FORA + h + CALCADA, f1 = H - CALCADA, a0 = h + CALCADA;
  for (const [sx, sz] of QUADRANTES) {
    const perfil = sx + sz > 0 ? 'casas' : sx + sz < 0 ? 'alto' : 'medio', R = (x0, z0, x1, z1) => [Math.min(x0 * sx, x1 * sx), Math.min(z0 * sz, z1 * sz), Math.max(x0 * sx, x1 * sx), Math.max(z0 * sz, z1 * sz)];
    faixaDeLotes(s, ...R(f0, a0, f1, f1), perfil); faixaDeLotes(s, ...R(a0, f0, f0 - CALCADA, f1), perfil);
  }
  const fora = arredores(s, leve);
  // árvores de rua, nas calçadas
  for (const l of lotes) {
    if (l.ilha) { K.arv.push([l.poly[0].x - 5.6, l.poly[0].y, 1.1, 0]); continue; }
    for (const q of reamostrar(deslocar(l.poly, 1.4), 9.5)) {
      if (Math.abs(q.x) > H - 3 || Math.abs(q.y) > H - 3 || pertoDe(q.x, q.y, CRUZES, 13) || pertoDe(q.x, q.y, ROTULAS, 17) || ocupado(q.x, q.y, 0.6)) continue;
      K.arv.push([q.x, q.y, 0.7 + K.r() * 0.2, 0]);
    }
  }

  // ---------- o chão ----------
  const ruas = { anel: reamostrar(quadrado(ANEL, ANEL_R), 0.5), fora: reamostrar(quadrado(FORA, FORA_R), 0.5) };
  const RES = leve ? 2048 : 4096;
  const planta = canvasTexture(RES, RES, (g) => {
    const k = RES / S; g.setTransform(k, 0, 0, k, k * H, k * H);
    g.fillStyle = COR.asfalto; g.fillRect(-H, -H, S, S);
    const r = rng(5); for (let i = 0; i < 30000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.07)'; const t = 0.08 + r() * 0.3; g.fillRect(r() * S - H, r() * S - H, t, t); }
    // remendos no asfalto
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},0.035)`; g.fillRect(r() * S - H, r() * S - H, 2 + r() * 6, 1 + r() * 3); }
    // faixas: tracejado no meio das vias e faixas de pedestre nos cruzamentos
    const longeDosCruzamentos = (p) => !pertoDe(p.x, p.y, CRUZES, 9) && !pertoDe(p.x, p.y, ROTULAS, ROTULA + 2);
    const tracejar = (pts, fechado) => { g.strokeStyle = 'rgba(240,238,230,0.82)'; g.lineWidth = 0.15; let acc = 0; g.beginPath(); for (let i = 1; i < pts.length + (fechado ? 1 : 0); i++) { const a = pts[i - 1], b = pts[i % pts.length]; acc += a.distanceTo(b); if (acc % 5 < 2.4 && longeDosCruzamentos(a)) { g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); } } g.stroke(); };
    tracejar(ruas.anel, true); tracejar(ruas.fora, true);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const pts = []; for (let t = ANEL; t <= H + 2; t += 0.5) pts.push(new V2(dx * t, dz * t)); tracejar(pts, false); }
    const zebra = (c, dir, dist) => { g.save(); g.translate(c.x + dir.x * dist, c.y + dir.y * dist); g.rotate(Math.atan2(dir.y, dir.x)); g.fillStyle = 'rgba(242,240,234,0.88)'; for (let t = -RUA / 2 + 0.7; t < RUA / 2 - 0.5; t += 0.95) g.fillRect(-1.3, t, 2.6, 0.5); g.restore(); };
    for (const c of CRUZES) { const n = c.clone().normalize(), t = new V2(-n.y, n.x); zebra(c, n, 7.6); zebra(c, t, 7.6); zebra(c, t.clone().negate(), 7.6); }
    for (const c of ROTULAS) for (const d of [[1, 0], [-1, 0], [0, 1], [0, -1]]) zebra(c, new V2(...d), ROTULA + 2.2);
    for (const c of ROTULAS) { g.strokeStyle = 'rgba(240,238,230,0.5)'; g.lineWidth = 0.15; g.setLineDash([1.2, 1.2]); g.beginPath(); g.arc(c.x, c.y, 10.6, 0, 7); g.stroke(); g.setLineDash([]); }
    // lotes: gramado, calçada com juntas e meio-fio
    const caminho = (p) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); };
    for (const l of lotes) {
      caminho(l.poly); g.fillStyle = COR.grama; g.fill(); g.save(); g.clip();
      for (let i = 0; i < 160; i++) { const x = r() * S - H, z = r() * S - H, rr = 2 + r() * 7, gr = g.createRadialGradient(x, z, 0, x, z, rr); gr.addColorStop(0, r() < 0.5 ? 'rgba(70,110,50,0.13)' : 'rgba(220,235,170,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rr, z - rr, rr * 2, rr * 2); }
      if (!l.ilha) { caminho(l.poly); g.lineWidth = CALCADA * 2; g.strokeStyle = COR.calcada; g.stroke(); g.setLineDash([0.06, 1.0]); g.strokeStyle = 'rgba(110,100,86,0.28)'; g.stroke(); g.setLineDash([]); g.lineWidth = 0.6; g.strokeStyle = COR.meio; g.stroke(); }
      g.restore();
    }
    for (const f of K.pinta) { g.save(); f(g); g.restore(); }
    // sombra de contato dos prédios, macia
    const sc = document.createElement('canvas'), q = 512; sc.width = sc.height = q; const sg = sc.getContext('2d'), kk = q / S; sg.setTransform(kk, 0, 0, kk, kk * H, kk * H); sg.fillStyle = '#000';
    for (const [x, z, w, d] of K.peg) sg.fillRect(x - w / 2 - 0.4, z - d / 2 - 0.4, w + 0.8, d + 0.8);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.3; g.filter = `blur(${Math.round(RES / 512)}px)`; g.drawImage(sc, 0, 0, RES, RES); g.filter = 'none'; g.globalAlpha = 1;
  });
  planta.anisotropy = 16;
  const chaoMat = new THREE.MeshStandardMaterial({ map: planta, roughness: 0.92 });
  const chao = add(scene, new THREE.PlaneGeometry(S, S), chaoMat, 0, 0, 0, -PI / 2); chao.castShadow = false;
  // os lotes em relevo usam a mesma planta, mapeada pelo mundo
  const topos = [], lados = [];
  for (const l of lotes) {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(l.poly.map((p) => new V2(p.x, -p.y))), { depth: MEIO, bevelEnabled: false, curveSegments: 1 }).rotateX(-PI / 2);
    const [g0, g1] = geo.groups, corta = (gr) => { const out = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'uv']) { const a = geo.attributes[n]; out.setAttribute(n, new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize)); } return out; };
    topos.push(corta(g0)); lados.push(corta(g1));
  }
  const topoGeo = mergeGeometries(topos), uv = topoGeo.attributes.uv, pos = topoGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / S + 0.5, 0.5 - pos.getZ(i) / S);
  add(scene, topoGeo, chaoMat).castShadow = false;
  add(scene, mergeGeometries(lados), mat('#cdc8bf', 0.9)).castShadow = false;
  // arredores: asfalto liso, quarteirões com calçada e grama
  const asf = add(scene, new THREE.PlaneGeometry(520, 520), mat(COR.asfalto, 0.95), 0, -0.02, 0, -PI / 2); asf.castShadow = false;
  const quarteiroes = [], gramas = [];
  for (const [x0, z0, x1, z1] of fora) { quarteiroes.push(box(x1 - x0, MEIO, z1 - z0, 0).translate((x0 + x1) / 2, MEIO / 2, (z0 + z1) / 2)); gramas.push(box(x1 - x0 - CALCADA * 2, 0.04, z1 - z0 - CALCADA * 2, 0).translate((x0 + x1) / 2, MEIO + 0.01, (z0 + z1) / 2)); }
  add(scene, mergeGeometries(quarteiroes), mat(COR.calcada, 0.9)).castShadow = false; add(scene, mergeGeometries(gramas), mat(COR.grama, 0.95)).castShadow = false;

  // ---------- árvores: três copas e um tronco, repetidos ----------
  const tom = (geo, y0, y1) => { const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = 0.6 + 0.4 * THREE.MathUtils.smoothstep(p.getY(i), y0, y1); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };
  const ico = (r, x, y, z) => new THREE.IcosahedronGeometry(r, 1).translate(x, y, z);
  const geoCopa = tom(mergeGeometries([ico(1.7, 0, 3.4, 0), ico(1.25, 1.0, 3.0, 0.4), ico(1.2, -0.8, 3.1, -0.5), ico(1.0, 0.2, 4.4, -0.2)]), 1.8, 5);
  const geoPinho = tom(mergeGeometries([new THREE.ConeGeometry(1.5, 2.6, 8).translate(0, 2.4, 0), new THREE.ConeGeometry(1.15, 2.2, 8).translate(0, 3.6, 0), new THREE.ConeGeometry(0.8, 1.8, 8).translate(0, 4.7, 0)]), 1.2, 5.6);
  const geoMoita = tom(new THREE.IcosahedronGeometry(0.9, 1).scale(1, 0.75, 1).translate(0, 0.6, 0), 0, 1.3);
  const folha = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), tipos = [[geoCopa, []], [geoPinho, []], [geoMoita, []]];
  for (const a of K.arv) tipos[a[3]][1].push(a);
  const verdes = ['#5f9b53', '#6aa65b', '#4f8c4a', '#78ab5c', '#5a9056'].map((c) => new THREE.Color(c)), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new V3(), e = new V3(), cima = new V3(0, 1, 0);
  const arvores = [], comTronco = K.arv.filter((a) => a[3] !== 2), tronco = new THREE.InstancedMesh(cyl(0.16, 0.24, 2.4, 6).translate(0, 1.2, 0), mat('#7a5a3c', 0.9), comTronco.length);
  for (const [geo, lista] of tipos) {
    if (!lista.length) continue; const im = new THREE.InstancedMesh(geo, folha, lista.length);
    lista.forEach(([x, z, k, t, y = MEIO], i) => { q.setFromAxisAngle(cima, K.r() * 6); im.setMatrixAt(i, m4.compose(v.set(x, y, z), q, e.setScalar(k))); im.setColorAt(i, t === 1 ? new THREE.Color('#3f7d4b') : verdes[i % verdes.length]); });
    im.castShadow = im.receiveShadow = true; scene.add(im); arvores.push(im);
  }
  comTronco.forEach(([x, z, k, , y = MEIO], i) => tronco.setMatrixAt(i, m4.compose(v.set(x, y, z), q.identity(), e.setScalar(k)))); tronco.castShadow = true; scene.add(tronco);

  // semáforos nos cruzamentos do anel
  const luzX = new THREE.MeshStandardMaterial({ color: '#3fd17a', emissive: '#3fd17a', emissiveIntensity: 1.2 }), luzZ = luzX.clone(), poste = mat('#3b3e41', 0.6);
  for (const c of CRUZES) {
    const n = c.clone().normalize(), t = new V2(-n.y, n.x);
    for (const [a, b, eixo] of [[1, 1, 0], [1, -1, 1], [-1, 1, 1], [-1, -1, 0]]) {
      const p = c.clone().addScaledVector(n, a * (h + 1.1)).addScaledVector(t, b * (h + 1.1)), radial = eixo === 1, x = Math.abs(n.x) > 0.5;
      add(s, cyl(0.07, 0.07, 4.4, 6), poste, p.x, MEIO + 2.2, p.y); add(s, box(0.3, 0.85, 0.3, 0.05), poste, p.x, MEIO + 4.6, p.y);
      // a lâmpada passa um pouco de cada face da caixa, para a cor aparecer de qualquer lado
      const l = add(s, ball(0.2, 12), (radial ? x : !x) ? luzX : luzZ, p.x, MEIO + 4.6, p.y); vivos.add(l); l.castShadow = false;
    }
  }
  // pontos de ônibus
  const rotaOnibus = rota([[FORA, FORA], [-FORA, FORA], [-FORA, -FORA], [FORA, -FORA]], FORA_R, false);
  const paradas = [0.18, 0.62].map((f) => {
    const sp = f * rotaOnibus.len, p = new V2(), d = new V2(); ponto(rotaOnibus, sp, p, d);
    const x = p.x - d.y * 4.2, z = p.y + d.x * 4.2, ry = Math.atan2(d.x, d.y);
    const g = group(s, x, MEIO, z, ry); add(g, box(0.1, 2.4, 3.6, 0), mat('#dfe6e8', 0.2), 0.9, 1.2, 0); add(g, box(1.8, 0.1, 3.8, 0.02), mat('#3b3e41', 0.6), 0.4, 2.45, 0); add(g, box(0.5, 0.45, 3, 0.03), mat('#8a6a4a', 0.8), 0.6, 0.45, 0);
    K.parados.push([x + Math.sin(ry) * 0.2, z, 0, MEIO], [x, z + Math.cos(ry) * 1.2, 0, MEIO]);
    return sp;
  });

  bake(s, new Set([giro, alvo, ...vivos]));

  // ---------- trânsito ----------
  const rotas = [
    rota([[ANEL, ANEL], [-ANEL, ANEL], [-ANEL, -ANEL], [ANEL, -ANEL]], ANEL_R, false), rota([[ANEL, ANEL], [-ANEL, ANEL], [-ANEL, -ANEL], [ANEL, -ANEL]], ANEL_R, true),
    rotaOnibus, rota([[FORA, FORA], [-FORA, FORA], [-FORA, -FORA], [FORA, -FORA]], FORA_R, true),
    ...QUADRANTES.map(([sx, sz], i) => rota([[0, ANEL], [0, FORA], [FORA, FORA], [FORA, 0], [ANEL, 0], [ANEL, ANEL]].map(([x, z]) => [x * sx, z * sz]), [7, 7, FORA_R, 7, 7, ANEL_R], (i + (sx * sz > 0 ? 0 : 1)) % 2 === 1)),
  ];
  const nCarros = [4, 4, 4, 5, 3, 3, 3, 3], frota = [], movem = nCarros.reduce((a, b) => a + b, 0), total = movem + K.estac.length;
  const carros = new THREE.InstancedMesh(CARRO(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.2 }), total);
  const onibus = new THREE.InstancedMesh(ONIBUS(), carros.material, 1), vans = new THREE.InstancedMesh(VAN(), carros.material, 2);
  for (const im of [carros, onibus, vans]) { im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); }
  for (let i = 0; i < total; i++) carros.setColorAt(i, PALETA[Math.floor(K.r() * PALETA.length)]);
  onibus.setColorAt(0, new THREE.Color('#ffffff')); vans.setColorAt(0, new THREE.Color('#ffffff')); vans.setColorAt(1, new THREE.Color('#ffffff'));
  let n = 0;
  rotas.forEach((tr, ri) => { for (let k = 0; k < nCarros[ri]; k++) frota.push({ tr, s: ((k + K.r() * 0.4) / nCarros[ri]) * tr.len, v: 0, vmax: 8 + K.r() * 3, comp: 4.3, im: carros, i: n++, x: 0, z: 0, hx: 0, hz: 1 }); });
  frota.push({ tr: rotaOnibus, s: rotaOnibus.len * 0.4, v: 0, vmax: 7, comp: 11, im: onibus, i: 0, paradas, parou: [], espera: 0, x: 0, z: 0, hx: 0, hz: 1 });
  frota.push({ tr: rotas[4], s: 20, v: 0, vmax: 8.5, comp: 5.2, im: vans, i: 0, x: 0, z: 0, hx: 0, hz: 1 }, { tr: rotas[7], s: 60, v: 0, vmax: 8.5, comp: 5.2, im: vans, i: 1, x: 0, z: 0, hx: 0, hz: 1 });
  K.estac.forEach(([x, y, z, ry], k) => carros.setMatrixAt(movem + k, m4.compose(v.set(x, y, z), q.setFromAxisAngle(cima, ry + (K.r() - 0.5) * 0.06), e.setScalar(1))));

  // ---------- pessoas: andam nas calçadas, param nas praças, sentam nos cafés ----------
  for (const l of lotes) { if (l.ilha) continue; const tr = trajeto(reamostrar(deslocar(l.poly, 1.3), 0.5), MEIO); K.lacos.push({ tr, n: Math.round(tr.len / (leve ? 30 : 18)) }); }
  const andantes = [];
  for (const L of K.lacos) for (let k = 0; k < L.n; k++) andantes.push({ tr: L.tr, s: K.r() * L.tr.len, v: (L.rapido ? 2.6 : 1.0 + K.r() * 0.5) * (L.rapido || K.r() < 0.5 ? 1 : -1), lat: (K.r() - 0.5) * 1.1, fase: K.r() * 6 });
  const NP = andantes.length + K.parados.length;
  const corpo = new THREE.InstancedMesh(box(0.46, 0.66, 0.28, 0.08).translate(0, 1.13, 0), mat('#ffffff', 0.8), NP);
  const pernas = new THREE.InstancedMesh(box(0.38, 0.82, 0.24, 0.05).translate(0, 0.41, 0), mat('#ffffff', 0.8), NP);
  const cabeca = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 10, 8).translate(0, 1.62, 0), mat('#ffffff', 0.7), NP);
  const camisas = ['#e8875b', '#2f9e8f', '#8a6fc4', '#e0577f', '#34373a', '#4a78b8', '#eeb02f', '#f3f1ec', '#c4663f', '#6f8796'].map((c) => new THREE.Color(c)), calcas = ['#2b2e31', '#3c4f6b', '#5b4a3c', '#6f6a66', '#c8b89a'].map((c) => new THREE.Color(c)), peles = ['#e2b48c', '#b97850', '#8d5a3b', '#f0c8a4', '#6b4430'].map((c) => new THREE.Color(c)), laranja = new THREE.Color('#ff8a1a');
  for (let i = 0; i < NP; i++) { const obra = i >= andantes.length && K.parados[i - andantes.length][4]; corpo.setColorAt(i, obra ? laranja : camisas[Math.floor(K.r() * camisas.length)]); pernas.setColorAt(i, calcas[Math.floor(K.r() * calcas.length)]); cabeca.setColorAt(i, peles[Math.floor(K.r() * peles.length)]); }
  for (const im of [corpo, pernas, cabeca]) { im.castShadow = false; im.frustumCulled = false; scene.add(im); }
  const giros = K.parados.map(() => K.r() * PI * 2);
  // sombras de contato de carros e pessoas
  const mancha = canvasTexture(64, 64, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
  const NS = frota.length + NP, sombras = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: mancha, transparent: true, depthWrite: false, color: '#000', polygonOffset: true, polygonOffsetFactor: -2 }), NS + K.estac.length);
  sombras.frustumCulled = false; sombras.castShadow = sombras.receiveShadow = false; scene.add(sombras);
  K.estac.forEach(([x, y, z, ry], k) => sombras.setMatrixAt(NS + k, m4.compose(v.set(x, y + 0.03, z), q.setFromAxisAngle(cima, ry), e.set(2.6, 1, 5.2))));

  // ---------- no céu: o dirigível da marca e o drone das entregas ----------
  const zep = new THREE.Group(); scene.add(zep);
  add(zep, new THREE.SphereGeometry(1, 32, 16).scale(9, 2.6, 2.6), mat('#f3f1ec', 0.45), 0, 0, 0);
  const faixaZep = canvasTexture(1024, 192, (c, w, hh) => { c.fillStyle = '#34373a'; c.fillRect(0, 0, w, hh); c.fillStyle = '#fbf4e6'; c.font = "800 130px 'Gabarito Variable', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('off.ice', w / 2, hh / 2 + 6); });
  for (const lado of [1, -1]) add(zep, new THREE.PlaneGeometry(8, 1.5), new THREE.MeshStandardMaterial({ map: faixaZep, roughness: 0.5 }), 0, 0.1, lado * 2.52, 0, lado > 0 ? 0 : PI).castShadow = false;
  for (let k = 0; k < 4; k++) add(zep, box(2.6, 0.12, 1.8, 0.04), mat(C.mostarda, 0.6), -7.6, 0, 0, k * (PI / 2), 0, 0).position.set(-7.6, Math.sin((k * PI) / 2) * 1.6, Math.cos((k * PI) / 2) * 1.6);
  add(zep, box(2.2, 0.7, 0.9, 0.2), mat('#34373a', 0.5), 0.5, -2.7, 0);
  const drone = new THREE.Group(); scene.add(drone);
  add(drone, box(0.9, 0.3, 0.9, 0.1), mat('#34373a', 0.5), 0, 0, 0); add(drone, box(0.6, 0.5, 0.6, 0.05), mat(C.mostarda, 0.7), 0, -0.55, 0);
  const helices = []; for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { add(drone, box(0.9, 0.08, 0.1, 0), mat('#34373a', 0.5), x * 0.45, 0.05, z * 0.45, 0, x * z > 0 ? -PI / 4 : PI / 4); helices.push(add(drone, cyl(0.42, 0.42, 0.03, 12), new THREE.MeshStandardMaterial({ color: '#cfd3d6', transparent: true, opacity: 0.5 }), x * 0.8, 0.2, z * 0.8)); }
  drone.scale.setScalar(1.8); drone.visible = false;
  const base = new V3(-3, topo + 1.5, -3), fila = [], voo = { ativo: false, t: 0, de: new V3(), para: new V3() };
  function entregar(i) { const at = portas[i]; if (at && fila.length < 3) fila.push(at.clone().setY(at.y - 3)); }

  // ---------- câmera e pós-processamento ----------
  const cam = new THREE.PerspectiveCamera(24, 1, 5, 1400), KT = Math.tan(THREE.MathUtils.degToRad(12));
  const vista = { alvo: new V3(2, 2, 2), az: PI / 4, polar: 0.92 };
  const longe = () => Math.max(50 / KT, ((innerWidth < 760 ? 52 : 86) / KT) * (innerHeight / innerWidth)); // no celular, as beiradas ficam de fora
  let composer = null, gtao = null; const tam = new V2();
  const borra = (dx, dy) => new ShaderPass({
    uniforms: { tDiffuse: { value: null }, passo: { value: new V2(dx, dy) }, foco: { value: 0.47 }, faixa: { value: 0.3 }, forca: { value: 3.2 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 passo; uniform float foco, faixa, forca; varying vec2 vUv;
      void main() { float d = max(0.0, abs(vUv.y - foco) - faixa); float r = clamp(d * forca, 0.0, 1.0); vec4 c = vec4(0.0); float t = 0.0;
        for (int i = -4; i <= 4; i++) { float w = exp(-float(i * i) / 8.0); c += texture2D(tDiffuse, vUv + passo * float(i) * r * 1.6) * w; t += w; } gl_FragColor = c / t; }`,
  });
  let bx = null, by = null;
  function render(renderer) {
    renderer.getDrawingBufferSize(tam);
    if (!composer) {
      composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(tam.x, tam.y, { type: THREE.HalfFloatType, samples: 4 }));
      composer.addPass(new RenderPass(scene, cam));
      if (!leve) { gtao = new GTAOPass(scene, cam, tam.x, tam.y); gtao.updateGtaoMaterial({ radius: 2.2, distanceExponent: 1.4, thickness: 2, scale: 1.25, samples: 16 }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 }); gtao.blendIntensity = 0.9; composer.addPass(gtao); }
      bx = borra(1, 0); by = borra(0, 1); composer.addPass(bx); composer.addPass(by); composer.addPass(new OutputPass());
      composer.ultimo = '';
    }
    const chave = `${tam.x}x${tam.y}`; if (composer.ultimo !== chave) { composer.ultimo = chave; composer.setPixelRatio(1); composer.setSize(tam.x, tam.y); bx.uniforms.passo.value.set(1 / tam.x, 0); by.uniforms.passo.value.set(0, 1 / tam.y); }
    composer.render();
  }

  // ---------- movimento ----------
  let quadro = 0;
  const p2 = new V2(), d2 = new V2(), clamp = THREE.MathUtils.clamp;
  function verde(eixo, t) { const f = t % 18; return eixo ? f >= 9 && f < 16 : f < 7; }
  function update(dt, t) {
    // névoa acompanha a distância da câmera
    const dist = cam.position.length(); scene.fog.near = dist * 0.92 + 20; scene.fog.far = dist + 300;
    // guindaste: gira devagar e sobe a carga
    giro.rotation.y = 0.8 + Math.sin(t * 0.09) * 1.2; const desce = 6 + (Math.sin(t * 0.21) * 0.5 + 0.5) * 18; gancho.position.y = -desce; cabo.scale.y = desce; cabo.position.y = -desce / 2;
    trole.position.z = 13 + Math.sin(t * 0.13) * 4;
    // chafariz e bandeiras
    praca.jatos.forEach((j, i) => { const k = 1 + Math.sin(t * 3 + i) * 0.18; j.scale.y = (i ? 1 : 1.8) * k; j.position.y = MEIO + 0.5 + (0.9 * j.scale.y) / (i ? 1 : 1); });
    for (const f of praca.bandeiras) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(t * 4.5 - x * 2.2 + f.position.x) * 0.12 * x); } p.needsUpdate = true; }
    // semáforos
    luzX.color.set(verde(0, t) ? '#3fd17a' : '#e0473f'); luzX.emissive.copy(luzX.color); luzZ.color.set(verde(1, t) ? '#3fd17a' : '#e0473f'); luzZ.emissive.copy(luzZ.color);
    // veículos: seguem a faixa, guardam distância, param no vermelho e nos pontos
    for (const c of frota) { ponto(c.tr, c.s, p2, d2); c.x = p2.x; c.z = p2.y; c.hx = d2.x; c.hz = d2.y; }
    for (const c of frota) {
      let alvoV = c.vmax;
      for (const o of frota) {
        if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z, ao = dx * c.hx + dz * c.hz; if (ao <= 0 || ao > 16) continue;
        if (Math.abs(dx * c.hz - dz * c.hx) > 1.9 || c.hx * o.hx + c.hz * o.hz < 0.2) continue;
        alvoV = Math.min(alvoV, Math.max(0, (ao - (c.comp + o.comp) / 2 - 1.6) * 1.3));
      }
      for (const k of CRUZES) {
        const dx = k.x - c.x, dz = k.y - c.z, d = Math.hypot(dx, dz); if (d < 7.2 || d > 18 || dx * c.hx + dz * c.hz < d * 0.75) continue;
        if (!verde(Math.abs(c.hx) > Math.abs(c.hz) ? 0 : 1, t)) alvoV = Math.min(alvoV, Math.max(0, (d - 9.2 - c.comp / 2) * 1.1));
      }
      if (c.paradas) c.paradas.forEach((sp, k) => { const d = (sp - c.s + c.tr.len) % c.tr.len; if (d > c.tr.len / 2) c.parou[k] = false; else if (!c.parou[k] && d < 16) { alvoV = Math.min(alvoV, Math.max(0, d * 0.7)); if (d < 0.6) { c.parou[k] = true; c.espera = 4; } } });
      if (c.espera > 0) { c.espera -= dt; alvoV = 0; }
      c.v += clamp(alvoV - c.v, -10 * dt, 3 * dt); c.s = (c.s + Math.max(0, c.v) * dt) % c.tr.len;
      c.im.setMatrixAt(c.i, m4.compose(v.set(c.x, 0.02, c.z), q.setFromAxisAngle(cima, Math.atan2(c.hx, c.hz)), e.setScalar(1)));
    }
    carros.instanceMatrix.needsUpdate = onibus.instanceMatrix.needsUpdate = vans.instanceMatrix.needsUpdate = true;
    frota.forEach((c, i) => sombras.setMatrixAt(i, m4.compose(v.set(c.x, 0.03, c.z), q.setFromAxisAngle(cima, Math.atan2(c.hx, c.hz)), e.set(c.comp > 6 ? 3.2 : 2.6, 1, c.comp + 0.8))));
    // pessoas
    let i = 0;
    for (const a of andantes) {
      a.s += a.v * dt; ponto(a.tr, a.s, p2, d2); const x = p2.x - d2.y * a.lat, z = p2.y + d2.x * a.lat, ry = Math.atan2(d2.x * Math.sign(a.v), d2.y * Math.sign(a.v)), pulo = Math.abs(Math.sin(t * 7 * Math.abs(a.v) + a.fase)) * 0.05;
      q.setFromAxisAngle(cima, ry); v.set(x, a.tr.y + pulo, z); m4.compose(v, q, e.setScalar(1)); corpo.setMatrixAt(i, m4); cabeca.setMatrixAt(i, m4); pernas.setMatrixAt(i, m4.compose(v.set(x, a.tr.y, z), q, e.set(1, 1, 1 + Math.sin(t * 7 + a.fase) * 0.2)));
      sombras.setMatrixAt(frota.length + i, m4.compose(v.set(x, a.tr.y + 0.03, z), q, e.setScalar(0.85))); i++;
    }
    K.parados.forEach(([x, z, sentado, y = MEIO], k) => {
      const ry = giros[k] + Math.sin(t * 0.3 + k) * 0.3, bal = sentado ? -0.42 : Math.sin(t * 1.3 + k) * 0.015; q.setFromAxisAngle(cima, ry);
      m4.compose(v.set(x, y + bal, z), q, e.setScalar(1)); corpo.setMatrixAt(i, m4); cabeca.setMatrixAt(i, m4); pernas.setMatrixAt(i, m4.compose(v.set(x, y + (sentado ? 0.0 : 0), z), q, e.set(1, sentado ? 0.5 : 1, 1)));
      sombras.setMatrixAt(frota.length + i, m4.compose(v.set(x, y + 0.03, z), q, e.setScalar(0.85))); i++;
    });
    corpo.instanceMatrix.needsUpdate = pernas.instanceMatrix.needsUpdate = cabeca.instanceMatrix.needsUpdate = sombras.instanceMatrix.needsUpdate = true;
    // dirigível em volta da cidade
    const az = t * 0.025; zep.position.set(Math.cos(az) * 105, 62 + Math.sin(t * 0.3) * 1.2, Math.sin(az) * 105); zep.rotation.y = -az - PI / 2; zep.rotation.z = Math.sin(t * 0.4) * 0.02;
    // drone: da sede até o cliente que mudou de etapa, e de volta
    if (!voo.ativo && fila.length) { voo.ativo = true; voo.t = 0; voo.de.copy(base); voo.para.copy(fila.shift()); drone.visible = true; }
    if (voo.ativo) {
      voo.t += dt / 9; const f = voo.t < 0.5 ? voo.t * 2 : 2 - voo.t * 2, s2 = THREE.MathUtils.smootherstep(f, 0, 1);
      drone.position.lerpVectors(voo.de, voo.para, s2); drone.position.y += Math.sin(s2 * PI) * 14; drone.children[1].visible = voo.t < 0.5;
      drone.rotation.y = Math.atan2(voo.para.x - voo.de.x, voo.para.z - voo.de.z) + (voo.t < 0.5 ? 0 : PI); helices.forEach((hh) => (hh.rotation.y += dt * 40));
      if (voo.t >= 1) { voo.ativo = false; drone.visible = false; }
    }
    if (++quadro % 4 === 0) sol.shadow.needsUpdate = true;
  }
  update(0, 0);
  return { scene, cam, vista, longe, update, render, alvo, marcos, giro, entregar };
}
