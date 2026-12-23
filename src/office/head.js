import * as THREE from 'three';
import { C, mat, canvasTexture } from './materials.js';
import { add, ball, cyl } from './room.js';
import { sculpt, part, frontZ, ell, cap, join, cut, smooth, mix } from './sculpt.js';
import { makeHair, hairline, side, curve } from './hair.js';

const spot = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
const hex = (a, b, t) => `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;

/** Pele com luz e sombra pintadas nas cores dos vértices, como numa ilustração. */
export function skinMaterial() {
  return new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, sheen: 0.55, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ff9d70') });
}
export function makeTone(pele) {
  const T = Object.fromEntries(Object.entries(pele).map(([k, v]) => [k, new THREE.Color(v)])), c = new THREE.Color();
  return (dark = 0, light = 0, red = 0) => { c.copy(T.base).lerp(T.corado, Math.min(red, 1)).lerp(T.luz, Math.min(light, 1)).lerp(T.sombra, Math.min(dark, 1)); return [c.r, c.g, c.b]; };
}

// ---------- medidas: transforma os controles (-1 a 1) em posições e tamanhos do rosto ----------
function measure(r = {}) {
  const v = (k) => r[k] ?? 0, W = 1 + 0.13 * v('largura'), comp = v('comprimento');
  return {
    W, comp, maxilar: 1 + 0.3 * v('maxilar'), queixo: 1 + 0.6 * v('queixo'), frente: 0.011 * v('queixoFrente'), bochecha: v('bochecha'), macas: 0.009 * v('macas'), testa: 0.016 * v('testa'), arcada: v('arcada'), orelha: 1 + 0.32 * v('orelha'), idade: Math.max(0, v('idade')),
    ex: 0.0328 * (1 + (W - 1) * 0.6) + 0.0046 * v('olhoDistancia'), ey: 0.0035 + 0.006 * v('olhoAltura'), R: 0.0206 * (1 + 0.17 * v('olhoTamanho')), inclina: 0.12 + 0.2 * v('olhoInclinacao'), abre: v('olhoAbertura'),
    sobY: 0.0075 * v('sobAltura'), sobArco: 0.005 * (1 + 0.95 * v('sobArco')), sobInc: 0.0095 * v('sobInclinacao'), sobGros: 1 + 0.6 * v('sobGrossura'),
    nw: 1 + 0.55 * v('narizLargura'), ny: -0.0105 * v('narizComprimento'), nz: 0.0105 * v('narizProjecao'), ponte: v('narizPonte'), ponta: 0.0065 * v('narizPonta'),
    my: -0.0105 * comp + 0.0055 * v('bocaAltura') - 0.004 * Math.max(0, v('narizComprimento')), mw: 1 + 0.3 * v('bocaLargura'), cima: 1 + 0.6 * v('labioCima'), baixo: 1 + 0.6 * v('labioBaixo'), sorriso: 0.0048 * v('sorriso'),
  };
}

// ---------- rosto ----------
function makeFace(m) {
  const { W, comp, maxilar: j, queixo: q, bochecha: b } = m;
  const skull = ell(0, 0.034, -0.012, 0.0745 * W, 0.086, 0.093), jaw = ell(0, -0.03 - 0.008 * comp, 0.019, 0.0575 * W * mix(1, j, 0.5), 0.0735 + 0.011 * comp, 0.067);
  const mandible = side(ell(0.032 * W * j, -0.054 - 0.012 * comp, 0.017, 0.0175 * j, 0.018 * mix(1, j, 0.6), 0.034)), chin = ell(0, -0.091 - 0.019 * comp, 0.0655 + m.frente, 0.0165 * q, 0.015 * mix(1, q, 0.25), 0.017);
  const brow = ell(0, 0.029, 0.07 + 0.0035 * m.arcada, 0.05 * W, 0.013, 0.016 + 0.0035 * m.arcada), cheek = side(ell(0.0415 * W, -0.022 + m.macas, 0.055, 0.0235 * (1 + 0.22 * b), 0.0175 * (1 + 0.34 * b), 0.0215 * (1 + 0.26 * b))), muzzle = ell(0, -0.062 + m.my, 0.068 + m.frente * 0.35, 0.027, 0.018, 0.018);
  const w = m.nw, ty = -0.0295 + m.ny, bridge = cap([0, 0.014, 0.0815 + m.nz * 0.25], [0, -0.0255 + m.ny, 0.0995 + m.nz * 0.85], 0.0054 * mix(1, w, 0.45), 0.0068 * mix(1, w, 0.75)), corcova = ell(0, -0.003 + m.ny * 0.4, 0.0885 + m.nz * 0.5 + 0.0042 * m.ponte, 0.0058, 0.011, 0.0058);
  const noseTip = ell(0, ty + m.ponta, 0.1035 + m.nz, 0.0092 * w, 0.0082 * mix(1, w, 0.3), 0.0105), nostril = side(ell(0.009 * w, ty - 0.003 + m.ponta * 0.35, 0.0925 + m.nz * 0.7, 0.0062 * mix(1, w, 0.8), 0.0058 * mix(1, w, 0.3), 0.0085));
  const k = m.R / 0.0206, socket = side(ell(m.ex - 0.0003, m.ey + 0.001, 0.097, 0.0245 * k, 0.0165 * k, 0.019)), o = m.orelha, ear = side(ell(0.077 * W, -0.006, -0.012, 0.009, 0.026 * o, 0.017 * o)), concha = side(ell(0.077 * W + 0.012, -0.004, -0.008, 0.009, 0.015 * o, 0.009 * o));
  return (x, y, z) => {
    let d = join(skull(x, y, z), jaw(x, y, z), 0.045);
    d = join(d, mandible(x, y, z), 0.034); d = join(d, chin(x, y, z), 0.034); d = join(d, cheek(x, y, z), 0.026); d = join(d, brow(x, y, z), 0.022);
    d = cut(d, socket(x, y, z), 0.015); d = join(d, muzzle(x, y, z), 0.03);
    d = join(d, bridge(x, y, z), 0.015); if (m.ponte > 0) d = join(d, corcova(x, y, z), 0.012);
    d = join(d, noseTip(x, y, z), 0.008); d = join(d, nostril(x, y, z), 0.007);
    return join(d, cut(ear(x, y, z), concha(x, y, z), 0.006), 0.008);
  };
}
const ZERO = measure(), RECUO = 0.0838 - frontZ(makeFace(ZERO), ZERO.ex, ZERO.ey); // quanto o olho sai do rosto médio

// ---------- pescoço: mesma pele da cabeça, em coordenadas do tronco ----------
const ESCALA = 1.22, NUCA = [0, 0.588, -0.012], CENTRO = [0, 0.643, 0.01]; // centro do rosto com a cabeça reta
const tendon = side(cap([0.04, 0.6, -0.026], [0.009, 0.45, 0.014], 0.008, 0.0065)), base = ell(0, 0.437, -0.022, 0.082, 0.034, 0.056);
function makeBust(face, k = 1) {
  const column = cap([0, 0.43, -0.034], [0, 0.63, -0.006], 0.0425 * k, 0.036 * k);
  const neck = (x, y, z) => join(join(column(x, y, z), tendon(x, y, z), 0.02), base(x, y, z), 0.05);
  return (x, y, z) => join(face((x - CENTRO[0]) / ESCALA, (y - CENTRO[1]) / ESCALA, (z - CENTRO[2]) / ESCALA) * ESCALA, neck(x, y, z), mix(0.024, 0.046, smooth(0.045, -0.02, z)));
}
/** quanto cada ponto segue a cabeça: 0 na base do pescoço, 1 no rosto */
const follow = (y, z, comp) => Math.max(smooth(0.465, 0.592, y), smooth(0.032, 0.066, z) * smooth(0.475 - 0.022 * comp, 0.505 - 0.022 * comp, y));

/** Monta a cabeça no tronco. A pele vai do rosto à base do pescoço e se curva entre os dois. */
export function createHead(torso, look) {
  const m = measure(look.rosto), face = makeFace(m), bust = makeBust(face, 1 + 0.2 * (look.corpo?.pescoco ?? 0)), hair = makeHair(look.cabelo.estilo), tone = makeTone(look.pele), { W, my, idade } = m;
  const fem = !!look.cilios, blush = fem ? 1 : 0.45, barba = look.barba || '', batom = look.batom || hex(look.pele.base, look.pele.corado, 0.55), sombraOlho = look.sombraOlho || hex(look.pele.base, look.pele.sombra, fem ? 0.45 : 0.25);
  const linha = (x, y, z) => hairline(x / W, y - m.testa, z);
  const pivot = new THREE.Group(), head = new THREE.Group(); pivot.add(head); pivot.position.set(...NUCA); head.position.set(0, 0.055, 0.022); head.scale.setScalar(ESCALA); torso.add(pivot); // gira na nuca, não no centro do rosto
  const flat = (g, mt) => { const o = add(head, g, mt); o.castShadow = false; return o; };

  /** área da barba: mandíbula, bigode e queixo, conforme o tipo */
  const pelos = (x, y, z) => {
    const a = Math.abs(x) / W, v = y - my, boca = (Math.hypot(a / (0.0255 * m.mw), (v + 0.0615) / 0.0108) - 1) * 0.0108, bigode = Math.max(Math.abs(v + 0.0475 + a * 0.16) - 0.0046, a - 0.029 * m.mw);
    const rosto = v + 0.049 - 0.05 * smooth(0.04, 0.068, a), queixo = Math.max(v + 0.052, a - 0.0265 * m.mw);
    return Math.max({ bigode, cavanhaque: Math.min(queixo, bigode), cheia: Math.min(rosto, bigode), rala: Math.min(rosto, bigode) }[barba] ?? 1, -boca, 0.004 - z, -0.122 - 0.02 * Math.max(0, m.comp) - y);
  };

  part('rosto', look.rosto, look.pele, look.corpo?.pescoco, barba, fem);
  const skinGeo = sculpt(bust, [-0.145, 0.4, -0.14], [0.145, 0.81, 0.18], 0.0042, (X, Y, Z) => {
    const x = Math.abs(X) / ESCALA, y = (Y - CENTRO[1]) / ESCALA, z = (Z - CENTRO[2]) / ESCALA, f = smooth(0.008, 0.05, z), xw = x / W, ye = y - m.ey + 0.0035, xe = x - m.ex + 0.0328, yn = y - m.ny, yb = y - my, yc = y - m.macas;
    const ruga = idade * (spot(x, y, 0.0235 - (yb + 0.045) * 0.35, -0.045 + my, 0.0028, 0.013) * 0.85 + spot(xe, ye, 0.034, -0.0215, 0.016, 0.0025) * 0.7 + spot(xe, ye, 0.058, -0.001, 0.005, 0.006) * 0.5 + (spot(x, y, 0, 0.058, 0.032, 0.0018) + spot(x, y, 0, 0.066, 0.028, 0.0018)) * 0.45);
    const dark = f * (spot(xe, ye, 0.033, 0.0225, 0.021, 0.007) * (0.5 + 0.25 * m.arcada) + spot(x, ye, 0.014, 0.006, 0.006, 0.012) * 0.35 + spot(xe, ye, 0.034, -0.018, 0.018, 0.005) * (0.1 + idade * 0.2) + spot(x / m.nw, yn, 0.0165, -0.026, 0.005, 0.013) * 0.22
      + spot(x, yn, 0, -0.0415, 0.011, 0.005) * 0.32 + spot(x, yb, 0, -0.0765, 0.012, 0.0035) * 0.4 + spot(x, yb, 0.029 * m.mw, -0.054, 0.005, 0.008) * 0.12 + ruga) + spot(xw, y, 0.06, -0.05 - 0.008 * m.comp, 0.013, 0.018) * (0.3 - 0.22 * m.bochecha)
      + smooth(-0.014, 0.004, linha(x, y, z)) * f * 0.42 + smooth(0.49, 0.535, Y) * smooth(0.6, 0.55, Y) * smooth(0.075, 0.03, Z) * smooth(-0.03, 0.02, Z) * 0.34 // sombra suave sob o queixo
      + (barba === 'rala' ? smooth(0.006, -0.008, pelos(x, y, z)) * 0.42 : 0);
    const light = f * (spot(x, yn * 0.8, 0, -0.008, 0.0042, 0.024) * 0.6 + spot(x, yn - m.ponta, 0, -0.03, 0.005, 0.005) * 0.6 + spot(x, y, 0, 0.056, 0.028, 0.013) * 0.35 + spot(xw, yc, 0.044, -0.01, 0.014, 0.0065) * 0.5 + spot(x, y + 0.019 * m.comp, 0, -0.092, 0.011, 0.008) * 0.4 + spot(x, yb, 0, -0.051, 0.006, 0.003) * 0.4);
    return tone(dark, light, f * (spot(xw, yc, 0.043, -0.028, 0.016, 0.011) * 0.5 * blush + spot(x, yn, 0, -0.034, 0.01, 0.007) * 0.25) + (xw > 0.074 ? 0.25 : 0));
  });
  const prepara = (geo) => {
  const at = geo.attributes.position, weights = new Float32Array(at.count * 4), bones = new Uint16Array(at.count * 4);
  for (let i = 0; i < at.count; i++) { const w = follow(at.getY(i), at.getZ(i), m.comp); weights[i * 4] = 1 - w; weights[i * 4 + 1] = w; bones[i * 4 + 1] = 1; }
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4)); geo.setAttribute('skinIndex', new THREE.BufferAttribute(bones, 4)); };
  new Set([skinGeo, skinGeo.userData.leve]).forEach((g) => g && prepara(g)); skinGeo.userData.prepara = prepara;
  const body = new THREE.SkinnedMesh(skinGeo, skinMaterial()); body.castShadow = body.receiveShadow = true; body.frustumCulled = false; torso.add(body);
  body.bind(new THREE.Skeleton([torso, pivot], [new THREE.Matrix4(), new THREE.Matrix4().makeTranslation(-NUCA[0], -NUCA[1], -NUCA[2])]), new THREE.Matrix4());

  part('cabelo', look.cabelo, m.W, m.testa);
  const dk = new THREE.Color(look.cabelo.cor), lt = new THREE.Color(look.cabelo.luz), c = new THREE.Color(), sobe = (y) => y - m.testa * smooth(0.02, 0.075, y) * 0.35;
  const hairMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 }), browMat = mat(look.sobrancelha?.cor ?? look.cabelo.cor, 0.7);
  const tint = (x, y, z) => { c.copy(dk).lerp(lt, Math.max(0, Math.min(1, hair.shine(x / W, sobe(y), z)))); return [c.r, c.g, c.b]; };
  // o recorte da testa acompanha a altura escolhida
  add(head, sculpt((x, y, z) => hair.field(x / W, sobe(y), z), hair.min.map((v, i) => (i ? v : v * W)), hair.max.map((v, i) => (i ? v + 0.008 : v * W)), 0.0036, tint), hairMat);
  if (hair.elastico) { const [x, y, z, r] = hair.elastico; add(head, new THREE.TorusGeometry(0.034 - r * 0.02, 0.0085, 10, 28), mat(C.framboesa, 0.8), x, y, z, 0.93 - Math.PI / 2 + 0.65 - r); }
  if (barba && barba !== 'rala') {
    part('barba', barba, look.rosto, look.cabelo);
    const fur = (x, y, z) => Math.sin(x * 250 + Math.sin(y * 120) * 1.2) * Math.sin(y * 170 + x * 90 + z * 60);
    flat(sculpt((x, y, z) => -join(-(face(x, y, z) - 0.0015 - 0.0028 * smooth(-0.005, -0.045, y - my) - fur(x, y, z) * 0.0007), -pelos(x, y, z), 0.006), [-0.098, -0.148, -0.002], [0.098, 0.02, 0.118], 0.0026, (x, y, z) => { c.copy(dk).lerp(lt, 0.3 + fur(x, y, z) * 0.22); return [c.r, c.g, c.b]; }), hairMat);
  }

  // ---------- olhos: grandes, com íris em degradê, delineado e cílios ----------
  const iris = canvasTexture(256, 128, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h); [[0, '#0d0705'], [0.4, '#0d0705'], [0.46, look.olhos[0]], [0.72, look.olhos[1]], [0.9, look.olhos[2]], [1, '#1b0d05']].forEach(([a, b]) => k.addColorStop(a, b));
    g.fillStyle = k; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2c878'; g.globalAlpha = 0.3; for (let i = 0; i < 34; i++) { g.beginPath(); g.moveTo(i * 7.6, h * 0.46); g.lineTo(i * 7.6 + 3, h * (0.6 + (i % 4) * 0.06)); g.stroke(); }
  });
  const white = mat('#fbf6ee', 0.22), irisMat = new THREE.MeshStandardMaterial({ map: iris, roughness: 0.2 }), lash = mat('#160b08', 0.6), lidMat = mat(sombraOlho, 0.5), lowMat = mat(hex(look.pele.base, look.pele.sombra, 0.3), 0.6), shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const R = m.R, oz = frontZ(face, m.ex, m.ey) + RECUO - R, eyes = [-1, 1].map((s) => {
    const o = new THREE.Group(); o.position.set(s * m.ex, m.ey, oz); o.rotation.set(0, s * (0.16 + (W - 1) * 0.3), s * m.inclina); head.add(o);
    const globe = new THREE.Group(); o.add(globe);
    add(globe, ball(R, 28), white); add(globe, new THREE.SphereGeometry(R + 0.0004, 32, 10, 0, Math.PI * 2, 0, 0.56).rotateX(Math.PI / 2), irisMat);
    add(globe, ball(0.0026, 10), shine, 0.0045, 0.0052, R - 0.0016); add(globe, ball(0.0012, 8), shine, -0.0045, -0.004, R - 0.0008);
    const upper = new THREE.Group(); o.add(upper);
    add(upper, new THREE.SphereGeometry(R + 0.0014, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), lidMat);
    add(upper, new THREE.TorusGeometry(R + 0.0016, fem ? 0.0017 : 0.001, 8, 36, Math.PI).rotateX(Math.PI / 2), lash);
    const r = R + 0.002; if (fem) [0.16, 0.36, 0.58, 0.82].forEach((a, i) => { // cílios no canto externo
      const dx = Math.cos(a) * s, dz = Math.sin(a), l = 0.0085 - i * 0.0013;
      add(upper, new THREE.ConeGeometry(0.0011, l, 5), lash, dx * (r + l * 0.35), l * 0.28, dz * (r + l * 0.35)).quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, 0.75, dz).normalize());
    });
    const lower = new THREE.Group(); o.add(lower); lower.rotation.x = 0.4;
    add(lower, new THREE.SphereGeometry(R + 0.001, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lowMat); add(lower, new THREE.TorusGeometry(R + 0.001, 0.0007, 6, 36, Math.PI).rotateX(Math.PI / 2), lash);
    o.traverse((q) => { q.castShadow = false; });
    return { globe, upper, lower };
  });

  // formas aplicadas sobre a pele: sobrancelhas, dentes e interior da boca
  part('tracos', look.rosto);
  const decal = (shape, h, min, max, mt) => flat(sculpt((x, y, z) => -join(-(face(x, y, z) - h), -shape(x, y), 0.0012), min, max, 0.0013), mt);
  const vivo = (o) => { o.userData.vivo = true; return o; }; // move-se sozinha: não pode ser fundida às vizinhas
  const bx = m.ex - 0.0198, brows = [-1, 1].map((s) => vivo(decal((x, y) => {
    const t = (x * s - bx) / (0.05 * W), k = Math.min(1, Math.max(0, t)), yc = 0.0386 + (m.ey - 0.0035) * 0.6 + m.sobY + m.sobArco * Math.sin(k * 2.5) - 0.0048 * k * k + m.sobInc * (k - 0.45);
    return Math.max(Math.abs(y - yc) - mix(0.0035, 0.0009, k ** 1.4) * m.sobGros * Math.sqrt(smooth(-0.05, 0.16, t)), (Math.abs(t - 0.5) - 0.5) * 0.05);
  }, 0.0015, s > 0 ? [0.004, 0.014, 0.03] : [-0.078, 0.014, 0.03], s > 0 ? [0.078, 0.066, 0.108] : [-0.004, 0.066, 0.108], browMat)));

  // ---------- boca: fechada (sorriso de lado) e aberta (falando, rindo) ----------
  const L = (x, y, lift = -0.0014) => [x * m.mw, y + my, frontZ(face, x * m.mw, y + my) + lift], lipMat = mat(batom, fem ? 0.34 : 0.6), line = mat('#4d1a1a'), cs = m.sorriso, caixa = (a, b) => [a.map((v, i) => (i === 0 ? v * m.mw : i === 1 ? v + my : v - 0.012)), b.map((v, i) => (i === 0 ? v * m.mw : i === 1 ? v + my + 0.006 : v + 0.014))];
  const chain = (pts) => side((x, y, z) => { let d = 1; for (const p of pts) d = join(d, p(x, y, z), 0.003); return d; });
  const shut = new THREE.Group(), wide = new THREE.Group(); head.add(shut, wide);
  const closed = chain([cap(L(0, -0.0562), L(0.0068, -0.0546), 0.0034 * m.cima, 0.0037 * m.cima), cap(L(0.0068, -0.0546), L(0.0245, -0.0568 + cs, -0.0006), 0.0037 * m.cima, 0.0009), cap(L(0, -0.0665), L(0.0095, -0.0652), 0.0058 * m.baixo, 0.0052 * m.baixo), cap(L(0.0095, -0.0652), L(0.0238, -0.0573 + cs, -0.0006), 0.0052 * m.baixo, 0.0009)]);
  shut.add(flat(sculpt(closed, ...caixa([-0.029, -0.08, 0.05], [0.029, -0.043, 0.106]), 0.0012), lipMat));
  const whole = (x, y, z) => Math.min(face(x, y, z), closed(x, y, z));
  shut.add(flat(new THREE.TubeGeometry(curve([-0.027, -0.019, -0.011, -0.005, 0, 0.005, 0.011, 0.019, 0.027].map((x) => { const u = Math.abs(x) / 0.025, y = -0.0606 + (0.0052 + cs) * u ** 2 + (fem ? x * 0.04 : 0) + my; return [x * m.mw, y, frontZ(whole, x * m.mw, y)]; })), 36, 0.0008, 6), line));
  // lábios mais à frente que os dentes, para eles ficarem sempre dentro da boca
  const F = 0.0008, lowLip = [0, 0.2, 0.4, 0.58, 0.74, 0.88, 1].map((u) => ({ p: L(0.0255 * u, -0.0545 - 0.0245 * (1 - u * u) ** 0.8, mix(F, -0.0002, u)), r: mix(0.0048 * mix(1, m.baixo, 0.7), 0.0012, u * u) }));
  const open = chain([cap(L(0, -0.0558, F), L(0.0085, -0.0546, F), 0.0036 * mix(1, m.cima, 0.7), 0.0038 * mix(1, m.cima, 0.7)), cap(L(0.0085, -0.0546, F), L(0.0255, -0.0533, -0.0002), 0.0038 * mix(1, m.cima, 0.7), 0.0012), ...lowLip.slice(1).map((b, i) => cap(lowLip[i].p, b.p, lowLip[i].r, b.r))]);
  wide.add(flat(sculpt(open, ...caixa([-0.031, -0.092, 0.045], [0.031, -0.042, 0.11]), 0.0012), lipMat));
  const naBoca = (f) => (x, y) => f(x / m.mw, y - my);
  const gape = (x, y) => { const u = Math.min(1, Math.abs(x) / 0.0235); return Math.max(y + 0.0562 - 0.003 * u * u, -0.0545 - 0.0235 * (1 - u * u) ** 0.62 - y, Math.abs(x) - 0.0235); };
  wide.add(decal(naBoca(gape), 0.0003, ...caixa([-0.027, -0.086, 0.045], [0.027, -0.048, 0.106]), mat('#4a1518', 0.6)));
  const teeth = (x, y) => Math.max(-0.0668 + 20 * x * x - y, Math.abs(x) - 0.0175); // arco único: mais alto no meio, some nos cantos
  wide.add(decal(naBoca((x, y) => Math.max(gape(x, y), teeth(x, y))), 0.0007, ...caixa([-0.027, -0.086, 0.045], [0.027, -0.048, 0.106]), mat('#f6efe4', 0.35)));
  wide.add(decal(naBoca((x, y) => Math.max(gape(x, y), Math.hypot(x / 0.0125, (y + 0.078) / 0.006) * 0.006 - 0.006)), 0.0006, ...caixa([-0.027, -0.088, 0.045], [0.027, -0.066, 0.106]), mat('#c8605f', 0.45)));
  wide.visible = false;

  if (look.brincos) for (const s of [-1, 1]) { const x = s * 0.083 * W, y = -0.006 - 0.024 * m.orelha; add(head, ball(0.0042, 12), mat(C.mostarda, 0.3, 0.7), x, y, -0.008); add(head, new THREE.TorusGeometry(0.0125, 0.0017, 8, 28), mat(C.mostarda, 0.3, 0.7), x, y - 0.015, -0.008, 0, 0.5); }

  if (look.oculos?.forma) {
    const frame = mat(look.oculos.cor, 0.35), gl = new THREE.Group(), x = m.ex + 0.0012, quad = look.oculos.forma === 'quadrado'; gl.position.set(0, m.ey - 0.0025, oz + R + 0.0172); head.add(gl);
    const quadro = new THREE.CatmullRomCurve3(Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2, e = (v) => Math.sign(v) * Math.abs(v) ** 0.45; return new THREE.Vector3(e(Math.cos(a)) * 0.0275, e(Math.sin(a)) * 0.0215, 0); }), true);
    for (const s of [-1, 1]) {
      add(gl, quad ? new THREE.TubeGeometry(quadro, 64, 0.0028, 8, true) : new THREE.TorusGeometry(0.0265, 0.0024, 8, 36), frame, s * x, 0, -0.005, 0, s * 0.2);
      add(gl, new THREE.TubeGeometry(curve([[s * (x + 0.026), 0.005, -0.01], [s * 0.08 * W, 0.007, -0.045], [s * 0.084 * W, 0.004, -0.1]]), 12, 0.0019, 6), frame);
    }
    add(gl, new THREE.TubeGeometry(curve([[-(x - 0.0262), 0.004, -0.001], [0, 0.007, 0.0045 + Math.max(0, m.nz) * 0.5], [x - 0.0262, 0.004, -0.001]]), 8, 0.0022, 6), frame);
    gl.traverse((q) => { q.castShadow = false; });
  }

  if (look.extra) { // headset de atendimento ou fones grandes
    const ex = new THREE.Group(); ex.scale.x = W; head.add(ex);
    const big = look.extra === 'fones', band = mat(big ? C.framboesa : '#2a3130', 0.45), pad = mat(C.tinta, 0.7), r = big ? 0.106 : 0.099;
    add(ex, new THREE.TorusGeometry(r, big ? 0.0078 : 0.0045, 10, 44, Math.PI), band, 0, 0.034, -0.016, -0.1).scale.y = big ? 1.12 : 1.1;
    for (const s of [-1, 1]) {
      add(ex, cyl(big ? 0.032 : 0.024, big ? 0.032 : 0.024, 0.018, 28), band, s * (big ? 0.104 : 0.097), -0.004, -0.012, 0, 0, Math.PI / 2);
      add(ex, cyl(big ? 0.029 : 0.021, big ? 0.029 : 0.021, 0.016, 28), pad, s * (big ? 0.091 : 0.086), -0.004, -0.012, 0, 0, Math.PI / 2);
      if (!big) add(ex, new THREE.CapsuleGeometry(0.0045, 0.03, 4, 8), band, s * 0.099, 0.022, -0.014);
    }
    if (!big) { const y = -0.068 + my; add(ex, new THREE.TubeGeometry(curve([[0.1, -0.012, -0.004], [0.098, -0.045, 0.045], [0.066, y, 0.092], [0.036, y, 0.11]]), 24, 0.0024, 8), band); add(ex, ball(0.0075, 14), pad, 0.033, y, 0.111); }
  }
  // olhos, sobrancelhas e boca juntos: de longe, some tudo de uma vez
  const feicoes = new THREE.Group(); head.add(feicoes); feicoes.add(...eyes.map((e) => e.globe.parent), ...brows, shut, wide);
  return { head: pivot, feicoes, eyes, brows, abre: m.abre, mouth(isOpen) { wide.visible = isOpen; shut.visible = !isOpen; } };
}
