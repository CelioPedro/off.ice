import * as THREE from 'three';
import { ell, cap, join, cut, smooth, mix } from './sculpt.js';

// Penteados. Cada um devolve o campo da escultura, os limites e o brilho (0 a 1) de cada ponto.
export const side = (f) => (x, y, z) => f(Math.abs(x), y, z); // espelha para os dois lados
export const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));

const O = [0, 0.04, -0.02], A = [0.0865, 0.096, 0.103];
const earGap = side(ell(0.093, -0.016, -0.004, 0.026, 0.03, 0.026));
export const hairline = (x, y, z) => { const a = Math.abs(x) / 0.0715, b = Math.abs(y + 0.04) / 0.112, q = Math.cbrt(a * a * a + b * b * b); return -join(-(q - 1) * 0.08, z - 0.026 - Math.max(0, y) * 0.22, 0.02); };
const clump = (p) => 1.14 - Math.sqrt(Math.sin(p) ** 2 + 0.02); // vale fino, dorso largo

/** mecha: corrente de cápsulas; com `lift`, apoiada sobre o crânio */
function lock(P, width, lift) {
  const n = 8, q = curve(P).getPoints(n).map((p, i) => {
    const d = [p.x - O[0], p.y - O[1], p.z - O[2]], k = lift ? (1 + lift) / Math.hypot(d[0] / A[0], d[1] / A[1], d[2] / A[2]) : 1;
    return [O[0] + d[0] * k, O[1] + d[1] * k, O[2] + d[2] * k, width * Math.sin(Math.PI * (0.16 + 0.8 * (i / n))) + 0.0009];
  });
  const caps = q.slice(1).map((b, i) => cap(q[i], b, q[i][3], b[3])), m = [0, 1, 2].map((i) => (Math.min(...q.map((a) => a[i])) + Math.max(...q.map((a) => a[i]))) / 2);
  const reach = Math.max(...q.map((a) => Math.hypot(a[0] - m[0], a[1] - m[1], a[2] - m[2]) + a[3]));
  /** distância até a mecha; para cedo quando ela está mais longe que `limit` */
  return (x, y, z, limit) => { const dx = x - m[0], dy = y - m[1], dz = z - m[2], far = Math.sqrt(dx * dx + dy * dy + dz * dz) - reach; if (far > limit) return far; let d = 1; for (const c of caps) d = Math.min(d, c(x, y, z)); return d; };
}
const withLocks = (d, locks, x, y, z) => { let l = 1; for (const k of locks) l = join(l, k(x, y, z, l + 0.006), 0.0055); return join(d, l, 0.006); };
/** brilho: mechas alternam de tom, vales escurecem */
const shineOf = (locks, groove) => (x, y, z) => {
  let best = 1, second = 1, id = 0; locks.forEach((k, i) => { const m = k(x, y, z, second); if (m < best) { second = best; best = m; id = i; } else if (m < second) second = m; });
  return (best < 0.003 ? Math.min(1, (second - best) / 0.007) * (0.55 + 0.15 * (id % 3)) : groove(x, y, z)) * mix(0.45, 1, smooth(-0.02, 0.1, y));
};

const fringe = () => [0, 1, 2, 3, 4].map((i) => lock([[-0.034 + i * 0.011, 0.112 - i * 0.004, 0.045 - i * 0.006], [0.006 + i * 0.012, 0.089 + i * 0.002, 0.07 - i * 0.008], [0.052 + i * 0.006, 0.062 + i * 0.006, 0.055 - i * 0.012], [0.08, 0.022 + i * 0.006, 0.022 - i * 0.012]], 0.0135 - i * 0.0006, 0.03));
const sweep = () => [0, 1, 2].map((i) => lock([[-0.034 - i * 0.009, 0.112 - i * 0.006, 0.043 - i * 0.008], [-0.056 - i * 0.005, 0.08, 0.042 - i * 0.014], [-0.076, 0.042, 0.016 - i * 0.014]], 0.0115, 0.02));

/** preso num coque bagunçado, com franja lateral */
function coque() {
  const loose = [lock([[0.074, 0.034, 0.03], [0.081, -0.008, 0.036], [0.077, -0.046, 0.044], [0.082, -0.078, 0.036]], 0.0062, 0), lock([[-0.073, 0.034, 0.03], [-0.08, -0.004, 0.034], [-0.077, -0.04, 0.041], [-0.081, -0.066, 0.034]], 0.0054, 0)];
  const tufts = [lock([[0.03, 0.15, -0.1], [0.052, 0.166, -0.1], [0.06, 0.185, -0.092]], 0.0065, 0), lock([[-0.02, 0.16, -0.11], [-0.04, 0.178, -0.115], [-0.062, 0.18, -0.108]], 0.006, 0), lock([[0.004, 0.165, -0.08], [0.012, 0.186, -0.07], [0.03, 0.196, -0.066]], 0.0055, 0)];
  const locks = [...fringe(), ...sweep(), ...loose, ...tufts], mass = ell(...O, ...A), bun = ell(0, 0.132, -0.088, 0.047, 0.042, 0.045);
  const axis = (y, z) => { const dy = y - 0.132, dz = z + 0.088; return [dy * 0.6 - dz * 0.8, dy * 0.8 + dz * 0.6]; }; // eixo cabeça → coque
  const combed = (x, up, along) => { const a = Math.atan2(x, up); return a * 7.5 + Math.sin(a * 3) * 0.7 + along * 9; }, swirl = (x, up, along) => Math.atan2(x, up) * 1.5 + along * 62;
  return {
    min: [-0.108, -0.1, -0.155], max: [0.108, 0.206, 0.108], elastico: [0, 0.108, -0.068, 0],
    field(x, y, z) {
      const [along, up] = axis(y, z), line = hairline(x, y, z);
      let d = cut(cut(mass(x, y, z), line, 0.012), earGap(x, y, z), 0.01);
      d = cut(d, y + 0.075 - Math.abs(x) * 0.15, 0.015);
      d += (clump(combed(x, up, along)) ** 1.6 * 0.0056 - 0.001) * smooth(0.02, 0.06, Math.sqrt(x * x + up * up)) * smooth(0.0, 0.022, line);
      d = join(d, bun(x, y, z) + clump(swirl(x, up, along)) ** 1.6 * 0.0072 - 0.002, 0.008);
      return withLocks(d, locks, x, y, z);
    },
    shine: shineOf(locks, (x, y, z) => { const [along, up] = axis(y, z); return (1 - clump(bun(x, y, z) < 0.012 ? swirl(x, up, along) : combed(x, up, along))) * 0.62; }),
  };
}

/** curto dos lados, topete penteado para trás */
function topete() {
  const locks = [-3, -2, -1, 0, 1, 2, 3].map((i) => { const x = i * 0.0155; return lock([[x * 1.02 - 0.004, 0.082 - Math.abs(i) * 0.004, 0.06 - Math.abs(i) * 0.005], [x * 1.1 + 0.004, 0.115 - Math.abs(i) * 0.003, 0.05 - Math.abs(i) * 0.004], [x * 1.2 + 0.008, 0.128 - Math.abs(i) * 0.005, 0.0], [x + 0.004, 0.108 - Math.abs(i) * 0.004, -0.085]], 0.0178 - Math.abs(i) * 0.0008, 0.055 - Math.abs(i) * 0.009); });
  const mass = ell(0, 0.039, -0.018, 0.081, 0.0915, 0.0985), groove = (x, y, z) => Math.abs(x) * 130 + y * 60 + z * 25;
  return {
    min: [-0.1, -0.085, -0.135], max: [0.1, 0.18, 0.12],
    field(x, y, z) {
      const line = hairline(x, y, z); let d = cut(cut(mass(x, y, z), line, 0.01), earGap(x, y, z), 0.008);
      d = cut(d, y + 0.052 - Math.abs(x) * 0.2, 0.012) + clump(groove(x, y, z)) * 0.0026 * smooth(0, 0.02, line);
      return withLocks(d, locks, x, y, z);
    },
    shine: shineOf(locks, (x, y, z) => (1 - clump(groove(x, y, z))) * 0.55),
  };
}

/** ondas soltas no alto, laterais médias */
function ondulado() {
  const locks = [-3, -2, -1, 0, 1, 2, 3, 4].map((i) => { const x = i * 0.0145, w = i % 2 ? 0.01 : -0.006; return lock([[x * 0.8, 0.122, -0.005], [x + w, 0.12 - Math.abs(i) * 0.004, 0.045], [x * 1.15 - w, 0.094 - Math.abs(i) * 0.005, 0.07], [x * 1.25 + w + 0.006, 0.066 + (i % 3) * 0.006, 0.076 - Math.abs(i) * 0.006]], 0.0142, 0.1); });
  const mass = ell(0, 0.042, -0.022, 0.0885, 0.0985, 0.105), wave = (x, y, z) => Math.sin(x * 105 + Math.sin(y * 60) * 1.4) * Math.sin(y * 92 + Math.sin(z * 70) * 1.3) * Math.sin(z * 100 + 0.6);
  return {
    min: [-0.112, -0.095, -0.145], max: [0.112, 0.175, 0.118],
    field(x, y, z) {
      const line = hairline(x, y, z); let d = cut(cut(mass(x, y, z), line, 0.012), earGap(x, y, z), 0.01);
      d = cut(d, y + 0.066 - Math.abs(x) * 0.15, 0.014) + wave(x, y, z) * 0.0075 * smooth(0, 0.02, line);
      return withLocks(d, locks, x, y, z);
    },
    shine: shineOf(locks, (x, y, z) => 0.28 - wave(x, y, z) * 0.45),
  };
}

/** cachos volumosos, na altura do queixo */
function cachos() {
  const mass = ell(0, 0.05, -0.03, 0.122, 0.118, 0.12), low = side(ell(0.073, -0.028, -0.018, 0.046, 0.062, 0.06)), back = ell(0, -0.02, -0.07, 0.085, 0.075, 0.06);
  const curl = (x, y, z) => Math.sin(x * 112 + Math.sin(y * 60) * 1.1) * Math.sin(y * 106 + Math.sin(z * 62) * 1.1) * Math.sin(z * 110 + Math.sin(x * 58) * 1.1);
  const front = [-3, -2, -1, 0, 1, 2, 3].map((i) => lock([[i * 0.019, 0.128 - Math.abs(i) * 0.008, 0.05], [i * 0.022 + 0.008, 0.112 - Math.abs(i) * 0.008, 0.082 - Math.abs(i) * 0.006], [i * 0.024 - 0.004, 0.084 - Math.abs(i) * 0.011, 0.086 - Math.abs(i) * 0.008]], 0.0165, 0));
  return {
    min: [-0.14, -0.105, -0.168], max: [0.14, 0.185, 0.118],
    field(x, y, z) {
      let d = join(join(mass(x, y, z), low(x, y, z), 0.03), back(x, y, z), 0.03);
      d = cut(d, hairline(x * 0.93, y, z - 0.004), 0.014) - Math.sqrt(Math.abs(curl(x, y, z)) + 0.02) * 0.0105 + 0.005;
      return withLocks(d, front, x, y, z);
    },
    shine: (x, y, z) => Math.max(0, Math.sqrt(Math.abs(curl(x, y, z))) * 0.85 - 0.1) * mix(0.5, 1, smooth(-0.06, 0.1, y)),
  };
}

/** chanel liso na altura do queixo, repartido de lado */
function chanel() {
  const mass = ell(0, 0.041, -0.02, 0.09, 0.0975, 0.105), skirt = ell(0, -0.018, -0.02, 0.106, 0.09, 0.102), locks = [...fringe(), ...sweep()];
  const groove = (x, y, z) => Math.atan2(x, z + 0.02) * 13 + y * 12;
  const tips = [1, -1].flatMap((s) => [0, 1, 2].map((i) => lock([[s * (0.08 + i * 0.003), 0.04, 0.026 - i * 0.02], [s * (0.094 + i * 0.002), -0.01, 0.032 - i * 0.022], [s * (0.092 + i * 0.002), -0.05, 0.036 - i * 0.022], [s * 0.074, -0.083, 0.05 - i * 0.024]], 0.0145, 0)));
  const all = [...locks, ...tips];
  return {
    min: [-0.128, -0.112, -0.146], max: [0.128, 0.166, 0.112],
    field(x, y, z) {
      const line = hairline(x, y, z); let d = cut(join(mass(x, y, z), skirt(x, y, z), 0.03), line, 0.012);
      d = cut(d, y + 0.078 + z * 0.12, 0.016) + (clump(groove(x, y, z)) ** 1.6 * 0.0046 - 0.001) * smooth(0, 0.022, line) * smooth(0.125, 0.09, y);
      return withLocks(d, all, x, y, z);
    },
    shine: shineOf(all, (x, y, z) => (1 - clump(groove(x, y, z))) * 0.7),
  };
}

/** raspado: só a sombra do cabelo, com textura fina */
function raspado() {
  const mass = ell(0, 0.0375, -0.0135, 0.0795, 0.0915, 0.0985), grao = (x, y, z) => Math.sin(x * 420 + y * 130) * Math.sin(y * 390) * Math.sin(z * 410 + x * 90);
  return {
    min: [-0.094, -0.075, -0.13], max: [0.094, 0.146, 0.1],
    field: (x, y, z) => cut(cut(cut(mass(x, y, z), hairline(x, y, z), 0.006), earGap(x, y, z), 0.006), y + 0.045 - Math.abs(x) * 0.25, 0.01) + grao(x, y, z) * 0.0004,
    shine: (x, y, z) => 0.22 + grao(x, y, z) * 0.2,
  };
}

/** rabo de cavalo alto, penteado para trás */
function rabo() {
  const mass = ell(0, 0.04, -0.02, 0.0845, 0.0945, 0.101), base = [0, 0.112, -0.1], groove = (x, y, z) => { const dy = y - base[1], dz = z - base[2]; return Math.atan2(x, dy * 0.55 + dz * 0.83) * 8 + Math.sqrt(x * x + dy * dy + dz * dz) * 14; };
  const cauda = [-2, -1, 0, 1, 2].map((i) => lock([[i * 0.006, 0.112, -0.1], [i * 0.015, 0.125 - Math.abs(i) * 0.004, -0.15], [i * 0.017 + 0.006, 0.05, -0.183 - (i % 2) * 0.006], [i * 0.013 + 0.012, -0.05, -0.165], [i * 0.007 + 0.016, -0.125, -0.14]], 0.0225, 0));
  const solta = [lock([[0.07, 0.05, 0.04], [0.08, 0.005, 0.04], [0.077, -0.038, 0.046]], 0.005, 0), lock([[-0.07, 0.05, 0.04], [-0.08, 0.01, 0.038], [-0.077, -0.03, 0.044]], 0.0045, 0)], locks = [...cauda, ...solta];
  return {
    min: [-0.106, -0.155, -0.225], max: [0.106, 0.165, 0.1], elastico: [0, 0.116, -0.114, 0.35],
    field(x, y, z) {
      const line = hairline(x, y, z); let d = cut(cut(mass(x, y, z), line, 0.012), earGap(x, y, z), 0.01);
      d = cut(d, y + 0.07 - Math.abs(x) * 0.15, 0.015) + (clump(groove(x, y, z)) ** 1.6 * 0.004 - 0.001) * smooth(0, 0.022, line) * smooth(0.02, 0.06, Math.hypot(x, y - base[1], z - base[2]));
      return withLocks(d, locks, x, y, z);
    },
    shine: shineOf(locks, (x, y, z) => (1 - clump(groove(x, y, z))) * 0.62),
  };
}

/** longo, repartido de lado, caindo nas costas e à frente dos ombros */
function longo() {
  const mass = ell(0, 0.042, -0.022, 0.0885, 0.0965, 0.104), costas = ell(0, -0.065, -0.062, 0.088, 0.115, 0.05), groove = (x, y, z) => Math.atan2(x, z + 0.03) * 12 + Math.sin(y * 30) * 0.8;
  const lados = [1, -1].flatMap((s) => [0, 1, 2].map((i) => lock([[s * 0.072, 0.07 - i * 0.004, 0.034 - i * 0.026], [s * (0.093 + i * 0.002), 0.0, 0.03 - i * 0.03], [s * (0.09 + i * 0.004), -0.075, 0.028 - i * 0.034], [s * (0.096 - i * 0.004), -0.14, 0.036 - i * 0.04], [s * 0.08, -0.178 + i * 0.008, 0.044 - i * 0.04]], 0.0172 - i * 0.001, 0)));
  const locks = [...fringe(), ...sweep(), ...lados];
  return {
    min: [-0.124, -0.205, -0.142], max: [0.124, 0.165, 0.108],
    field(x, y, z) {
      const line = hairline(x, y, z); let d = cut(join(mass(x, y, z), costas(x, y, z), 0.04), line, 0.012);
      d += (clump(groove(x, y, z)) ** 1.6 * 0.0048 - 0.001) * smooth(0, 0.022, line) * smooth(0.125, 0.09, y);
      return withLocks(d, locks, x, y, z);
    },
    shine: (x, y, z) => 0.2 + shineOf(locks, (a, b, c) => (1 - clump(groove(a, b, c))) * 0.7)(x, y, z) * 0.8,
  };
}

const ESTILOS = { coque, topete, ondulado, cachos, chanel, raspado, rabo, longo };
export const makeHair = (estilo) => (ESTILOS[estilo] ?? ondulado)();
