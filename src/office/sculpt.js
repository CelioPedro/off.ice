import * as THREE from 'three';

// Escultura por campo de distância: formas simples fundidas com transição suave, depois convertidas em malha.
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp01 = (t) => Math.min(1, Math.max(0, t));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** união suave */
export const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** corte suave: tira b de a */
export const cut = (a, b, k) => -join(-a, b, k);

export const ell = (cx, cy, cz, rx, ry, rz) => (x, y, z) => {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz, k0 = Math.sqrt(px * px + py * py + pz * pz), qx = px / rx, qy = py / ry, qz = pz / rz;
  return k0 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / Math.sqrt(qx * qx + qy * qy + qz * qz);
};
export const cap = (a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], L = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp01((px * bx + py * by + pz * bz) / L), qx = px - bx * h, qy = py - by * h, qz = pz - bz * h;
    return Math.sqrt(qx * qx + qy * qy + qz * qz) - ra - (rb - ra) * h;
  };
};

// fita: as esculturas de uma pessoa saem sempre na mesma ordem, então dá para gravá-las e tocá-las de volta
let tape = null, detail = 1;
export const recordTape = () => { tape = { rec: [] }; };
export const playTape = (geos) => { tape = geos ? { geos, i: 0, n: 0 } : null; };
export const stopTape = () => { const r = tape?.rec; tape = null; return r; };
/** 1 = máximo; valores maiores dão malhas mais leves */
export const setDetail = (k) => { detail = k; };
const common = new Map();
// quem usa um boneco modelado no Blender só aproveita os gestos: o corpo esculpido nem é calculado
let oculto = false;
const vazia = () => { const g = new THREE.BufferGeometry(), a = () => new THREE.BufferAttribute(new Float32Array(9), 3); g.setAttribute('position', a()); g.setAttribute('normal', a()); g.setAttribute('color', a()); g.setIndex([0, 1, 2]); return g; };
export const soGestos = (criar) => { oculto = true; try { return criar(); } finally { oculto = false; } };
/** peça igual para todos: esculpida uma vez só */
export const shared = (key, make) => { if (oculto) return vazia(); if (!common.has(key)) { const t = tape; tape = null; common.set(key, make()); tape = t; } return common.get(key); };
// memória por parte: no montador, mexer no nariz não refaz a roupa
let memo = null, prefix = '', serial = 0;
export const useMemo = () => { memo = new Map(); };
export const inMemo = (g) => [...common.values()].includes(g) || (!!memo && [...memo.values()].includes(g));
export const part = (nome, ...deps) => { prefix = `${nome}|${detail}|${JSON.stringify(deps)}`; serial = 0; };

/** Converte o campo em malha lisa (surface nets). `paint` devolve a cor de cada vértice. */
export function sculpt(...args) {
  if (oculto) return vazia();
  if (memo) {
    const k = `${prefix}#${serial++}`; let g = memo.get(k); if (g) memo.delete(k); else g = net(...args);
    memo.set(k, g); if (memo.size > 260) { const [velha, geo] = memo.entries().next().value; memo.delete(velha); geo.dispose(); } return g;
  }
  const temLeve = args[3] >= 0.0026, pronta = tape?.geos?.[tape.i++]; // a gravação traz só a versão leve; a completa chega depois, por `ordem`
  if (pronta) { if (temLeve) { pronta.userData.leve = pronta; pronta.userData.ordem = tape.n++; } return pronta; }
  const cheia = net(...args), leve = temLeve ? net(...args.slice(0, 3), args[3] * 2.3, args[4]) : null; if (leve) cheia.userData.leve = leve;
  tape?.rec?.push({ cheia, leve }); return cheia;
}

function net(f, min, max, res, paint) {
  res *= res < 0.002 ? Math.min(detail, detail > 1.9 ? 1.8 : 1.35) : detail; // lábios e sobrancelhas não aguentam malha grossa
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / res) + 1), [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1);
  const at = (i, j, k) => i + nx * (j + ny * k);
  // blocos longe da superfície recebem um valor só; o campo é calculado ponto a ponto apenas perto dela
  const B = 4, reach = B * res * 1.5 + 0.004;
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const mid = f(min[0] + (I + B / 2) * res, min[1] + (J + B / 2) * res, min[2] + (K + B / 2) * res), skip = Math.abs(mid) > reach;
    for (let k = K; k < Math.min(K + B, nz); k++) for (let j = J; j < Math.min(J + B, ny); j++) for (let i = I; i < Math.min(I + B, nx); i++) val[at(i, j, k)] = skip ? mid : f(min[0] + i * res, min[1] + j * res, min[2] + k * res);
  }

  const pos = [], nor = [], col = [], idx = [], e = res * 0.4, v = [0, 0, 0], c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0;
    for (let q = 0; q < 8; q++) { c[q] = val[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (c[q] < 0) neg++; }
    if (!neg || neg === 8) continue;
    let count = 0; v.fill(0);
    for (let a = 0; a < 8; a++) for (let bit = 1; bit < 8; bit <<= 1) {
      const b = a | bit; if (b === a || (c[a] < 0) === (c[b] < 0)) continue;
      const t = c[a] / (c[a] - c[b]); count++;
      v[0] += (a & 1) + (bit === 1 ? t : 0); v[1] += ((a >> 1) & 1) + (bit === 2 ? t : 0); v[2] += (a >> 2) + (bit === 4 ? t : 0);
    }
    const x = min[0] + (i + v[0] / count) * res, y = min[1] + (j + v[1] / count) * res, z = min[2] + (k + v[2] / count) * res;
    // gradiente com quatro amostras em tetraedro
    const a1 = f(x + e, y - e, z - e), a2 = f(x - e, y - e, z + e), a3 = f(x - e, y + e, z - e), a4 = f(x + e, y + e, z + e);
    const gx = a1 - a2 - a3 + a4, gy = -a1 - a2 + a3 + a4, gz = -a1 + a2 - a3 + a4, gl = Math.hypot(gx, gy, gz) || 1;
    id[at(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx / gl, gy / gl, gz / gl);
    if (paint) col.push(...paint(x, y, z));
  }
  const quad = (a, b, c2, d, flip) => { if (flip) idx.push(a, c2, b, a, d, c2); else idx.push(a, b, c2, a, c2, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = val[at(i, j, k)] < 0;
    if (s !== val[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== val[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== val[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  if (paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); return g;
}

/** Altura da superfície em z, vista de frente: usada para assentar sobrancelhas, boca e óculos no rosto. */
export function frontZ(f, x, y, from = 0.2) {
  let z = from; for (let i = 0; i < 80; i++) { const d = f(x, y, z); if (d < 1e-4) break; z -= d * 0.8; } return z;
}
