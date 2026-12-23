import * as THREE from 'three';
import { C, mat } from './materials.js';
import { add, cyl, ball, fundir } from './room.js';
import { sculpt, shared, part, setDetail, frontZ, ell, cap, join, cut, smooth, mix } from './sculpt.js';
import { createHead, skinMaterial, makeTone } from './head.js';
import { side, curve } from './hair.js';

const { damp } = THREE.MathUtils;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------- mãos ----------
function handGeometry(tone, curl, thumb) {
  const parts = [], palm = ell(0, 0, 0.045, 0.036, 0.0145, 0.048), wrist = ell(0, 0, -0.002, 0.023, 0.018, 0.04);
  [0.066, 0.075, 0.069, 0.052].forEach((len, i) => {
    let p = [0.0255 - i * 0.0168, 0.001 - Math.abs(i - 1.3) * 0.0015, 0.078 - Math.abs(i - 1.2) * 0.004], a = curl[0] + i * 0.05; const out = (1.3 - i) * 0.05;
    [0.42, 0.32, 0.26].forEach((q, k) => { const l = len * q, b = [p[0] + out * l, p[1] - Math.sin(a) * l, p[2] + Math.cos(a) * l]; parts.push(cap(p, b, 0.0086 - k * 0.0008, 0.0079 - k * 0.0008)); p = b; a += curl[1]; });
  });
  const t1 = cap([0.022, -0.004, 0.018], thumb[0], 0.0135, 0.0105), t2 = cap(thumb[0], thumb[1], 0.0102, 0.0082);
  return sculpt((x, y, z) => {
    let f = 1; for (const p of parts) f = join(f, p(x, y, z), 0.003);
    return join(join(join(palm(x, y, z), wrist(x, y, z), 0.02), f, 0.008), join(t1(x, y, z), t2(x, y, z), 0.005), 0.014);
  }, [-0.05, -0.085, -0.045], [0.075, 0.03, 0.16], 0.0042, (x, y, z) => tone(smooth(0.0, -0.016, y) * 0.35 + smooth(0.02, -0.03, z) * 0.1, smooth(0.004, 0.014, y) * 0.22, smooth(0.085, 0.13, z) * 0.3));
}

/** Tubo recalculado a cada quadro, para o cotovelo dobrar sem emendas. `end` corta a manga; `radius` dá o volume. */
function armTube(material, end, radius, folds, color, curva = 0.075) {
  const N = 26, M = 16, g = new THREE.BufferGeometry(), P = new Float32Array((N + 1) * (M + 1) * 3), Q = new Float32Array(P.length), idx = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setIndex(idx);
  if (color) { const K = new Float32Array(P.length); for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) K.set(color((i / N) * end, (j / M) * Math.PI * 2), (i * (M + 1) + j) * 3); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); }
  const tipPos = v(), tipDir = v();
  const mesh = new THREE.Mesh(g, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const d1 = v(), d2 = v(), n = v(), t = v(), b = v(), p = v(), a0 = v(), a1 = v();
  return { mesh, tipPos, tipDir, update(s, e, w, pole) {
    d1.copy(e).sub(s); d2.copy(w).sub(e); const l1 = d1.length(), l2 = d2.length(); d1.divideScalar(l1); d2.divideScalar(l2);
    n.crossVectors(d1, pole).normalize(); const r = curva; a0.copy(e).addScaledVector(d1, -r); a1.copy(e).addScaledVector(d2, r);
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * end;
      if (u < 0.4) { p.copy(s).addScaledVector(d1, (u / 0.4) * (l1 - r)); t.copy(d1); }
      else if (u > 0.6) { p.copy(a1).addScaledVector(d2, ((u - 0.6) / 0.4) * (l2 - r)); t.copy(d2); }
      else { const k = (u - 0.4) / 0.2; p.set(0, 0, 0).addScaledVector(a0, (1 - k) ** 2).addScaledVector(e, 2 * k * (1 - k)).addScaledVector(a1, k * k); t.copy(d1).lerp(d2, k).normalize(); }
      b.crossVectors(t, n).normalize();
      const rad = radius(u);
      for (let j = 0; j <= M; j++) {
        const a = (j / M) * Math.PI * 2, cx = Math.cos(a), sx = Math.sin(a), k = ((i * (M + 1)) + j) * 3, inner = Math.max(0, cx);
        const rr = rad + Math.sin(u * 75 + Math.sin(a * 2)) * folds * (Math.exp(-(((u - 0.48) / 0.12) ** 2)) * (0.3 + inner) + 0.25);
        for (let q = 0; q < 3; q++) { const m = b.getComponent(q) * cx + n.getComponent(q) * sx; Q[k + q] = m; P[k + q] = p.getComponent(q) + m * rr; }
      }
    }
    tipPos.copy(p); tipDir.copy(t);
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  } };
}

/** Pessoa sentada, montada a partir de uma ficha de team.js. Braços resolvidos a cada quadro até o alvo das mãos. */
export function createPerson(look) {
  setDetail(look.detalhe ?? 1.28);
  const { posto, corpo = {} } = look, capuz = look.roupa.tipo === 'moletom', roupa = { ...look.roupa, capuz, tipo: look.roupa.tipo === 'aberta' ? 'aberta' : 'fechada' };
  const lado = posto.lado, medida = (k) => corpo[k] ?? 0, peso = medida('peso'), ombro = 0.126 + 0.02 * medida('ombros') + 0.006 * Math.max(0, peso), larg = 1 + 0.1 * peso, forte = (1 + 0.14 * medida('bracos') + 0.05 * medida('ombros')) * (1 + 0.07 * peso), altura = 1 + 0.07 * medida('altura');
  const root = new THREE.Group(); root.position.set(posto.x, 0, posto.z); root.rotation.y = posto.giro;
  const tone = makeTone(look.pele), skin = skinMaterial(), shirt = mat(roupa.cor, 0.85), tee = mat(roupa.baixo ?? roupa.cor, 0.9), gold = mat(C.mostarda, 0.3, 0.7), denim = mat(look.calca, 0.9), hemCor = `#${new THREE.Color(look.calca).lerp(new THREE.Color('#ffffff'), 0.14).getHexString()}`;

  // quadril e pernas: articuladas, para sentar, levantar e andar
  const gordo = 1 + 0.14 * peso, quadril = new THREE.Group(), bacia = ell(0, 0, -0.035, 0.158 * gordo, 0.1, 0.135); root.add(quadril);
  add(quadril, shared(`bacia${peso.toFixed(1)}`, () => sculpt((x, y, z) => bacia(x, y, z) + Math.sin(y * 70 + x * 30) * 0.0015, [-0.22, -0.14, -0.21], [0.22, 0.14, 0.14], 0.0105)), denim);
  const COXA = 0.405, CANELA = 0.47, SENTADO = 0.585, EM_PE = 0.979;
  const legs = [-1, 1].map((s) => {
    const perna = armTube(denim, 0.965, (u) => gordo * (mix(0.083, 0.062, smooth(0, 0.45, u)) - 0.013 * smooth(0.5, 0.95, u)), 0.0028, null, 0.095); root.add(perna.mesh);
    const barra = add(root, new THREE.TorusGeometry(0.047 * mix(1, gordo, 0.7), 0.0075, 10, 28).rotateX(Math.PI / 2), mat(hemCor, 0.9)); barra.userData.vivo = true;
    const shoe = new THREE.Group(); root.add(shoe); add(shoe, cyl(0.034, 0.032, 0.1, 18), mat(C.creme, 0.9), 0, 0.11, 0.01);
    const heel = ell(0, 0.05, 0, 0.04, 0.05, 0.05), toe = ell(0, 0.034, 0.11, 0.043, 0.034, 0.07), mid = cap([0, 0.065, 0.02], [0, 0.04, 0.1], 0.036, 0.03);
    const sh = (x, y, z) => join(join(heel(x, y, z), toe(x, y, z), 0.04), mid(x, y, z), 0.03);
    add(shoe, shared('tenis', () => sculpt((x, y, z) => cut(sh(x, y, z), y - 0.02, 0.004), [-0.06, 0, -0.07], [0.06, 0.12, 0.2], 0.0065)), mat(look.tenis, 0.8));
    add(shoe, shared('sola', () => sculpt((x, y, z) => cut(cut(sh(x, Math.max(y, 0.03), z) - 0.004, 0.026 - y, 0.004), y - 0.003, 0.003), [-0.065, -0.006, -0.075], [0.065, 0.04, 0.2], 0.0065)), mat(C.creme, 0.8));
    for (let i = 0; i < 3; i++) add(shoe, new THREE.CapsuleGeometry(0.0035, 0.034, 4, 8), mat(C.creme), 0, 0.094 - i * 0.009, 0.048 + i * 0.022, 0.4, 0, Math.PI / 2);
    return { s, perna, barra, shoe, quad: v(), joelho: v(), pe: v() };
  });
  const andar = { fase: 0, ritmo: 0, postura: look.emPe ? 0 : 1, alto: -1 };
  const eixo = v(), dobra = v();
  /** altura do quadril e posição dos pés para a postura e o passo atuais */
  function solveLegs(dt) {
    andar.postura = damp(andar.postura, api.sentado ? 1 : 0, 5.5, dt); andar.ritmo = damp(andar.ritmo, api.velocidade / 1.15, 8, dt);
    // o corpo desce com os pés afastados e sobe quando a perna de apoio está reta
    const es = smooth(0.02, 0.98, andar.postura), k = Math.min(1.2, andar.ritmo), A = 0.23 * k; andar.fase += (dt * api.velocidade * Math.PI) / (2 * 0.23);
    const y = mix(EM_PE - (0.006 + 0.046 * Math.cos(andar.fase) ** 2) * k, SENTADO, es), parada = es === 1 || (k < 0.005 && es === 0);
    if (parada && Math.abs(andar.alto - y) < 1e-4) return y; andar.alto = parada ? y : -1; // parada: as pernas não mudam, não há o que recalcular
    quadril.position.y = y;
    for (const l of legs) {
      const ph = andar.fase + (l.s > 0 ? Math.PI : 0), sobe = Math.max(0, -Math.sin(ph)) * 0.085 * k, z = mix(A * Math.cos(ph), 0.37, es), x = l.s * mix(0.078, 0.108, es);
      l.quad.set(l.s * 0.082 * mix(1, gordo, 0.5), y, -0.005); l.pe.set(x, 0.11 + sobe, z);
      eixo.copy(l.pe).sub(l.quad); const d = Math.min(eixo.length(), COXA + CANELA - 0.003); eixo.normalize(); l.pe.copy(l.quad).addScaledVector(eixo, d);
      const along = (COXA * COXA - CANELA * CANELA + d * d) / (2 * d), out = Math.sqrt(Math.max(0, COXA * COXA - along * along));
      dobra.set(l.s * 0.08, es, 1); dobra.addScaledVector(eixo, -dobra.dot(eixo)).normalize(); l.joelho.copy(l.quad).addScaledVector(eixo, along).addScaledVector(dobra, out);
      l.perna.update(l.quad, l.joelho, l.pe, dobra); l.barra.position.copy(l.perna.tipPos); l.barra.quaternion.setFromUnitVectors(Y.set(0, -1, 0), l.perna.tipDir);
      l.shoe.position.set(l.pe.x, l.pe.y - 0.11, l.pe.z - 0.01); l.shoe.rotation.set(sobe * 5, l.s * mix(0.07, 0.16, es), 0);
    }
    return y;
  }

  // tronco
  part('tronco', roupa, corpo);
  const torso = new THREE.Group(); torso.position.set(0, 0.56, -0.03); root.add(torso);
  const hem = ell(0, 0.055, 0, 0.162 * gordo, 0.07, 0.137 * gordo), waist = ell(0, 0.16, 0, 0.118 * larg * (corpo.busto ? 1 : 1.06) * (1 + 0.1 * peso), 0.13, 0.09 * (1 + 0.24 * peso)), ribs = ell(0, 0.3, -0.005, 0.133 * larg, 0.145, 0.098 * (1 + 0.1 * peso)), barriga = ell(0, 0.135, 0.04 + 0.018 * peso, 0.1, 0.088, 0.062 + 0.03 * peso), bust = side(ell(0.056, 0.295, 0.06, 0.055, 0.055, 0.046)), shoulders = side(cap([0, 0.418, -0.012], [ombro, 0.399, -0.008], 0.056, 0.049)), traps = cap([0, 0.36, -0.015], [0, 0.48, -0.022], 0.085, 0.06);
  const trunk = (x, y, z) => { let d = join(hem(x, y, z), waist(x, y, z), 0.06); d = join(d, ribs(x, y, z), 0.07); if (corpo.busto) d = join(d, bust(x, y, z), 0.05); if (peso > 0.15) d = join(d, barriga(x, y, z), 0.06); d = join(d, shoulders(x, y, z), 0.07); return join(d, traps(x, y, z), 0.05); };
  const under = (x, y, z) => cut(trunk(x, y, z), (roupa.role ? 0.5 - (z + 0.02) * 0.2 : 0.462 - (z + 0.02) * 0.5) - y, 0.005) + Math.sin(y * 80 + x * 20) * 0.0016 * smooth(0.26, 0.1, y);
  let onTop = under;
  const zf = (x, y, lift) => [x, y, frontZ((a, b, c) => trunk(a, b, c) - 0.0105, x, y, 0.3) + lift];
  if (roupa.tipo === 'aberta') { // camiseta por baixo, camisa aberta por cima
  add(torso, sculpt(under, [-0.25, 0.0, -0.18], [0.25, 0.53, 0.2], 0.0095), tee);
  add(torso, new THREE.TorusGeometry(0.064, 0.0065, 12, 44), tee, 0, 0.458, -0.02, Math.PI / 2 + 0.46).scale.y = 0.95;
  const opening = (x, y, z) => Math.max(Math.abs(x) - 0.03 - 0.028 * smooth(0.28, 0.45, y) - 0.05 * smooth(0.14, 0.0, y), -z);
  const body = (x, y, z) => cut(cut(trunk(x, y, z) - 0.0105 - smooth(0.12, 0.0, y) * 0.008, opening(x, y, z), 0.006), 0.478 - (z + 0.02) * 0.4 - y, 0.006)
    + Math.sin(y * 60 + Math.sin(x * 26 + z * 14) * 1.8) * 0.0036 * smooth(0.3, 0.12, y) + Math.sin(Math.abs(x) * 70 + y * 48) * 0.0016;
  const lapel = [[0, 0.49, -0.084], [0.046, 0.494, -0.066], [0.073, 0.478, -0.022], zf(0.071, 0.448, 0.002), zf(0.06, 0.4, 0.004)], collar = lapel.slice(1).map((b, i) => cap(lapel[i], b, [0.0125, 0.013, 0.0125, 0.013][i], [0.013, 0.0125, 0.013, 0.017][i]));
  const collarField = side((x, y, z) => { let d = 1; for (const k of collar) d = join(d, k(x, y, z), 0.006); return d; });
  const pocket = (x, y, z) => -join(-(trunk(x, y, z) - 0.0155), -Math.max(Math.abs(x - 0.082) - 0.027, Math.abs(y - 0.325) - 0.029, -z), 0.004);
  add(torso, sculpt(body, [-0.26, -0.03, -0.2], [0.26, 0.52, 0.22], 0.0085), shirt);
  add(torso, sculpt(collarField, [-0.1, 0.36, -0.11], [0.1, 0.52, 0.13], 0.005), shirt);
  if (roupa.role) { const gola = add(torso, cyl(0.0495, 0.078, 0.1, 36), tee, 0, 0.456, -0.023, 0.16); gola.scale.z = 0.95; add(torso, new THREE.TorusGeometry(0.0495, 0.0062, 10, 36), tee, 0, 0.505, -0.0155, Math.PI / 2 + 0.16).scale.y = 0.95; }
  if (roupa.bolso) add(torso, sculpt(pocket, [0.048, 0.288, 0.03], [0.116, 0.362, 0.15], 0.003), shirt);
  for (let i = 0; i < 4; i++) add(torso, cyl(0.0065, 0.0065, 0.004, 16), mat(C.creme, 0.4), ...zf(-0.047, 0.335 - i * 0.07, 0.003), Math.PI / 2);
  if (roupa.bolso) add(torso, new THREE.TubeGeometry(curve([zf(0.083, 0.353, 0.012), zf(0.087, 0.39, 0.016)]), 4, 0.0035, 8), mat(C.framboesa, 0.4)); // lápis no bolso
  } else { // moletom com capuz ou camiseta
    const solta = roupa.capuz ? 0.0135 : 0.006, gola = (z) => 0.468 - (z + 0.02) * (roupa.capuz ? 0.42 : 0.5);
    onTop = (x, y, z) => cut(trunk(x, y, z) - solta - smooth(0.12, 0.0, y) * solta * 0.6, gola(z) - y, 0.006) + Math.sin(y * 62 + Math.sin(x * 24 + z * 12) * 1.8) * 0.0034 * smooth(0.3, 0.1, y) + Math.sin(Math.abs(x) * 64 + y * 44) * 0.0014;
    add(torso, sculpt(onTop, [-0.265, -0.03, -0.205], [0.265, 0.52, 0.225], 0.0085), shirt);
    if (roupa.capuz) {
      const pts = [[0, 0.468, -0.105, 0.03], [0.05, 0.482, -0.085, 0.029], [0.085, 0.47, -0.03, 0.024], [0.078, 0.442, 0.032, 0.018], [0.042, 0.41, 0.083, 0.0145], [0, 0.392, 0.101, 0.012]], caps = pts.slice(1).map((b, i) => cap(pts[i], b, pts[i][3], b[3]));
      add(torso, sculpt(side((x, y, z) => { let d = 1; for (const k of caps) d = join(d, k(x, y, z), 0.01); return d + Math.sin(z * 70 + x * 40) * 0.0012; }), [-0.125, 0.36, -0.15], [0.125, 0.53, 0.13], 0.0065), shirt);
      for (const s of [-1, 1]) { const a = zf(s * 0.03, 0.385, 0.012), b = zf(s * 0.036, 0.29, 0.01); add(torso, new THREE.TubeGeometry(curve([a, zf(s * 0.04, 0.34, 0.012), b]), 12, 0.0032, 8), mat(C.creme, 0.8)); add(torso, ball(0.0055, 10), mat(C.creme, 0.8), ...b); }
    } else add(torso, new THREE.TorusGeometry(0.0655, 0.0075, 12, 44), shirt, 0, 0.464, -0.02, Math.PI / 2 + 0.46).scale.y = 0.95;
  }
  if (look.colar) {
  const chainY = (x) => 0.356 + 0.062 * (Math.abs(x) / 0.05) ** 2, onTee = (x, y) => [x, y, frontZ(onTop, x, y, 0.3) + 0.002];
  add(torso, new THREE.TubeGeometry(curve([-0.05, -0.034, -0.017, 0, 0.017, 0.034, 0.05].map((x) => onTee(x, chainY(x)))), 40, 0.0016, 6), gold);
  add(torso, ball(0.0085, 16), mat(C.framboesa, 0.25), ...onTee(0, 0.35)).scale.set(0.85, 1.3, 0.6);
  }
  const { head, feicoes, eyes, brows, mouth, abre } = createHead(torso, look); // inclui o pescoço

  // braços: lado -1 = direita da pessoa (caneta), +1 = esquerda (avalia a peça)
  part('maos', look.pele);
  const L1 = 0.31 * mix(1, altura, 0.6), L2 = 0.28 * mix(1, altura, 0.6), rest = handGeometry(tone, [0.12, 0.28], [[0.042, -0.01, 0.048], [0.047, -0.014, 0.078]]), grip = look.mao && handGeometry(tone, [0.55, 0.72], [[0.04, -0.02, 0.055], [0.031, -0.036, 0.087]]);
  const arms = [-1, 1].map((s) => {
    const hand = new THREE.Group(); root.add(hand); const h = add(hand, s < 0 && grip ? grip : rest, skin); h.scale.set(-s * 1.06, 1.06, 1.06).multiplyScalar(forte);
    const skinArm = armTube(skin, 1, (u) => forte * (mix(0.036, 0.0385, smooth(0.5, 0.62, u)) - 0.0155 * smooth(0.64, 0.98, u)), 0, (u, a) => tone(0.28 * Math.max(0, Math.cos(a)) + (roupa.manga === 'dobrada' ? 0.3 * smooth(0.64, 0.58, u) : 0), 0.25 * Math.max(0, -Math.cos(a)) * smooth(0.6, 0.8, u)));
    const longa = roupa.manga === 'longa', curta = roupa.manga === 'curta', grossa = (u) => mix(mix(0.046, 0.0595, smooth(0, 0.14, u)), 0.0505, smooth(0.12, 0.45, u));
    const sleeve = armTube(shirt, longa ? 0.965 : curta ? 0.34 : 0.6, (u) => grossa(u) * mix(1, forte, 0.8) + (curta ? 0.006 * smooth(0.2, 0.34, u) : 0) - (longa ? 0.0165 * smooth(0.6, 0.95, u) : 0), curta ? 0.0015 : 0.0034);
    const cuff = new THREE.Group(); root.add(skinArm.mesh, sleeve.mesh, cuff);
    if (!longa) cuff.scale.set(mix(1, forte, 0.8), 1, mix(1, forte, 0.8));
    if (longa) add(cuff, new THREE.TorusGeometry(0.0315 * forte, 0.0075, 10, 28), shirt, 0, -0.002, 0, Math.PI / 2);
    else if (curta) add(cuff, new THREE.TorusGeometry(0.0565, 0.0045, 10, 32), shirt, 0, 0, 0, Math.PI / 2);
    else { add(cuff, cyl(0.0515, 0.053, 0.034, 28), shirt, 0, -0.012, 0); add(cuff, new THREE.TorusGeometry(0.0475, 0.0062, 10, 30), shirt, 0, 0.005, 0, Math.PI / 2); add(cuff, new THREE.TorusGeometry(0.049, 0.0062, 10, 30), shirt, 0, -0.029, 0, Math.PI / 2); } // dobrada no antebraço
    if (s > 0 && look.pulseiras) [[C.framboesa, -0.03, 0.0042], [C.gelo, -0.04, 0.0036], [C.mostarda, -0.0485, 0.0036]].forEach(([c, z, r], i) => add(hand, new THREE.TorusGeometry(0.0268 + i * 0.0006, r, 10, 28), mat(c, 0.4), 0, 0, z, 0.06 * (i - 1)).scale.y = 0.9); // pulseiras
    return { s, hand, layers: [skinArm, sleeve], cuff, sleeve, local: v(s * ombro, 0.402, -0.01), shoulder: v(), pos: v(s * 0.15, 0.85, 0.5), target: v(), dir: v(0, 0, 1), dirT: v(0, 0, 1), up: v(0, 1, 0), upT: v(0, 1, 0) };
  });
  let objeto = null; // caneta ou celular: some quando a pessoa usa o teclado
  if (look.mao === 'caneta') {
  const pen = objeto = new THREE.Group(); arms[0].hand.add(pen); pen.position.set(0.03, -0.062, 0.112); pen.quaternion.setFromUnitVectors(v(0, 1, 0), v(0.12, 0.8, -0.45).normalize());
  add(pen, cyl(0.0055, 0.0055, 0.15, 12), mat(C.creme, 0.4), 0, 0.085, 0); add(pen, cyl(0.0055, 0.001, 0.018, 12), mat(C.tinta, 0.4), 0, 0.002, 0);
  }
  if (look.mao === 'celular') { const cel = objeto = new THREE.Group(); arms[0].hand.add(cel); cel.position.set(0.004, -0.034, 0.098); cel.rotation.x = 0.1; add(cel, new THREE.BoxGeometry(0.074, 0.009, 0.15), mat(C.framboesa, 0.35)); add(cel, new THREE.BoxGeometry(0.066, 0.001, 0.138), new THREE.MeshBasicMaterial({ color: '#bfe6ee' }), 0, -0.0052, 0); }

  const toT = v(), wrist = v(), elbow = v(), pole = v(), X = v(), Y = v(), M = new THREE.Matrix4();
  function solve(a) {
    a.shoulder.copy(a.local).applyMatrix4(torso.matrix);
    toT.copy(a.pos).addScaledVector(a.dir, -0.075).sub(a.shoulder);
    const d = Math.min(Math.max(toT.length(), 0.1), L1 + L2 - 0.004); toT.normalize(); wrist.copy(a.shoulder).addScaledVector(toT, d);
    const along = (L1 * L1 - L2 * L2 + d * d) / (2 * d), out = Math.sqrt(Math.max(0, L1 * L1 - along * along));
    pole.set(a.s * 0.55, -1, -0.2); pole.addScaledVector(toT, -pole.dot(toT)).normalize();
    elbow.copy(a.shoulder).addScaledVector(toT, along).addScaledVector(pole, out); for (const l of a.layers) l.update(a.shoulder, elbow, wrist, pole);
    a.cuff.position.copy(a.sleeve.tipPos); a.cuff.quaternion.setFromUnitVectors(Y.set(0, 1, 0), a.sleeve.tipDir);
    X.crossVectors(a.up, a.dir).normalize(); Y.crossVectors(a.dir, X); M.makeBasis(X, Y, a.dir); a.hand.quaternion.setFromRotationMatrix(M); a.hand.position.copy(wrist);
  }

  const now = { yaw: 0, pitch: 0.35, tilt: 0, lean: 0.12, twist: 0, gx: 0, gy: 0, lift: 0, arch: 0, squint: 0, talk: 0 };
  const api = {
    root, head, look, mode: look.rotina?.[0][0] ?? 'desenhar', sentado: !look.emPe, velocidade: 0, olhar: null, get postura() { return andar.postura; }, /** fora da tela: só senta ou levanta, sem mover o corpo */ assentar(dt) { andar.postura = damp(andar.postura, api.sentado ? 1 : 0, 5.5, dt); },
    update(t, dt) {
      const [R, L] = arms, to = { yaw: 0.05, pitch: 0.36, tilt: -0.05, lean: 0.15, twist: 0, gx: Math.sin(t * 2.3) * 0.12, gy: 0.16, lift: 0, arch: 0.15, squint: 0.1, talk: 0 };
      R.target.set(-0.06, 0.87, 0.56); R.dirT.set(0.28, -0.22, 0.92); R.upT.set(-0.35, 1, 0);
      L.target.set(0.23, 0.818, 0.53); L.dirT.set(-0.55, -0.06, 0.8); L.upT.set(0.12, 1, 0);
      if (api.mode === 'desenhar') {
        R.target.x += Math.sin(t * 2.3) * 0.075; R.target.z += Math.sin(t * 3.7) * 0.04;
        const peek = smooth(0.75, 0.9, Math.sin(t * 0.45)); // confere o monitor de vez em quando
        to.yaw = mix(to.yaw, 0, peek); to.pitch = mix(to.pitch, 0.02, peek); to.gx = mix(to.gx, 0, peek); to.lean = mix(to.lean, 0.07, peek);
        if (peek > 0.5) R.target.set(-0.08, 0.87, 0.54);
      }
      if (['digitar', 'falar', 'rir'].includes(api.mode)) { // mãos no teclado, olhos na tela ao lado
        const tec = api.mode === 'digitar' ? 1 : 0, olha = Math.sin(t * 0.7) > 0.7 ? 0.2 : 1, rato = api.mode === 'digitar' && Math.sin(t * 0.43) > 0.35;
        R.target.set(-0.1 + Math.sin(t * 5.1) * 0.02 * tec, 0.832 + Math.abs(Math.sin(t * 11)) * 0.012 * tec, 0.56); R.dirT.set(0.16, -0.14, 0.95); R.upT.set(-0.1, 1, 0);
        if (rato) { R.target.set(-0.36 + Math.sin(t * 1.7) * 0.025, 0.838, 0.55 + Math.sin(t * 2.3) * 0.015); R.dirT.set(-0.05, -0.12, 0.99); }
        L.target.set(0.1 + Math.sin(t * 4.3) * 0.02 * tec, 0.832 + Math.abs(Math.sin(t * 9.4 + 1)) * 0.012 * tec, 0.56); L.dirT.set(-0.16, -0.14, 0.95); L.upT.set(0.1, 1, 0);
        Object.assign(to, { yaw: Math.sin(t * 0.37) * 0.07, pitch: mix(0.32, 0.1, olha), tilt: 0, lean: 0.1, twist: 0, gx: Math.sin(t * 1.9) * 0.1, gy: mix(0.2, 0.04, olha) });
      }
      if (api.mode === 'falar') { // conversa gesticulando
        L.target.set(0.27 + Math.sin(t * 2.1) * 0.05, 1.0 + Math.sin(t * 3.3) * 0.045, 0.4); L.dirT.set(0.15 + Math.sin(t * 2.6) * 0.2, 0.55, 0.75); L.upT.set(0.55, 0.45, -0.5);
        Object.assign(to, { yaw: 0.12 + Math.sin(t * 0.9) * 0.2, pitch: 0.04 + Math.sin(t * 2.7) * 0.04, tilt: Math.sin(t * 1.1) * 0.07, gx: 0, gy: 0, lift: 0.6 + Math.sin(t * 1.7) * 0.5, talk: 1 });
      }
      if (api.mode === 'rir') Object.assign(to, { pitch: -0.06 + Math.sin(t * 9) * 0.03, yaw: 0.1, lean: 0.04, gx: 0, gy: 0, lift: 1.1, squint: 0.6, talk: 2 });
      if (api.mode === 'posar') { // no montador: mãos no colo, olhando para a câmera
        R.target.set(-0.13, 0.7, 0.3); R.dirT.set(0.3, -0.12, 0.95); R.upT.set(-0.15, 1, 0); L.target.set(0.13, 0.7, 0.3); L.dirT.set(-0.3, -0.12, 0.95); L.upT.set(0.15, 1, 0);
        Object.assign(to, { yaw: Math.sin(t * 0.5) * 0.06, pitch: 0.02, tilt: Math.sin(t * 0.7) * 0.02, lean: 0.02, gx: 0, gy: 0, arch: 0, squint: 0 });
      }
      if (api.mode === 'celular') { // rolando a tela
        R.target.set(-0.05, 1.0 + Math.sin(t * 1.3) * 0.006, 0.37); R.dirT.set(0.22, 0.85, 0.42); R.upT.set(-0.1, -0.35, 0.9);
        Object.assign(to, { yaw: -0.08, pitch: 0.3, tilt: -0.07, lean: 0.05, gx: -0.05, gy: 0.2 + Math.sin(t * 2.4) * 0.05, lift: 0.4, arch: 0.4 });
      }
      if (api.mode === 'ouvir' || api.mode === 'conferir' || api.mode === 'elogiar') Object.assign(to, { yaw: 0.8 * lado, pitch: 0.0, tilt: 0.1, lean: 0.03, twist: 0.2 * lado, gx: 0.4 * lado, gy: 0, lift: 1, arch: 0.2, squint: -0.5, talk: 1 });
      if (api.mode === 'conferir') Object.assign(to, { yaw: 0.95 * lado, pitch: 0.16, gx: 0.3 * lado + Math.sin(t * 2.2) * 0.1, gy: 0.12, lift: 0.1, arch: 1, squint: 0.5, talk: 0 }); // lê o painel do robô
      if (api.mode === 'elogiar') Object.assign(to, { pitch: 0.04 + Math.sin(t * 7) * 0.07, squint: 0.4, talk: 2 });
      if (api.mode === 'avaliar' || api.mode === 'pensar') { // mão no queixo, pensando
        Object.assign(to, { yaw: 0.5 + Math.sin(t * 1.3) * 0.05, pitch: 0.36, tilt: 0.1, lean: 0.14, twist: 0.1, gx: 0.1 + Math.sin(t * 1.9) * 0.15, gy: 0.2, lift: 0.1, arch: 1, squint: 0.7 });
        L.target.set(0.1, 0.985, 0.222); L.dirT.set(-0.45, 0.8, -0.28); L.upT.set(0.5, 0.35, 0.8);
        if (api.mode === 'pensar') Object.assign(to, { yaw: Math.sin(t * 0.5) * 0.22, pitch: 0.08, twist: 0, gx: Math.sin(t * 0.5) * 0.2, gy: -0.08 });
      }
      if (api.mode === 'aprovar') { Object.assign(to, { yaw: 0.6, pitch: 0.14 + Math.sin(t * 7) * 0.05, tilt: 0.03, lean: 0.2, twist: 0.22, gx: 0.1, gy: 0.15, lift: 1.2, squint: 0.2, talk: 2 }); L.target.set(0.53, 0.825, 0.5); L.dirT.set(0.35, -0.14, 0.9); }
      const quadrilY = solveLegs(dt), dy = quadrilY - SENTADO;
      if (!api.sentado || andar.postura < 0.6) { // em pé: braços soltos, balançando no passo, salvo quando há um gesto
        const m = api.mode, k = Math.min(1, andar.ritmo), b = Math.cos(andar.fase) * 0.2 * k, solto = (a, z) => { a.target.set(a.s * (ombro + 0.07), 0.425 + dy + Math.abs(z) * 0.12, 0.05 + z); a.dirT.set(a.s * 0.04, -1, 0.14 + z * 1.4); a.upT.set(a.s, 0, 0.15); };
        const braco = L.target.y, maoL = m === 'falar' || m === 'pensar' || m === 'avaliar';
        if (maoL && k < 0.2) { L.target.y = braco + dy; L.target.z -= 0.04; } else solto(L, b);
        solto(R, -b);
        if (m === 'carregar') { L.target.set(0.05, 0.79 + dy, 0.36); L.dirT.set(-1, 0.1, 0.1); L.upT.set(0.1, -0.15, 1); } // pasta junto ao peito
        if (m === 'apontar') { R.target.set(-0.3, 1.14 + dy + Math.sin(t * 2.4) * 0.02, 0.45); R.dirT.set(-0.3, 0.4, 0.86); R.upT.set(0, 1, -0.4); }
        if (m === 'aplaudir') { const v2 = 0.045 + Math.abs(Math.sin(t * 8.5)) * 0.06; R.target.set(-v2, 1.0 + dy, 0.35); R.dirT.set(0.3, 0.6, 0.74); R.upT.set(-1, 0.15, 0.2); L.target.set(v2, 1.0 + dy, 0.35); L.dirT.set(-0.3, 0.6, 0.74); L.upT.set(1, 0.15, 0.2); }
        if (m !== 'falar' && m !== 'pensar' && m !== 'rir') Object.assign(to, { yaw: 0, pitch: 0.03, tilt: Math.sin(t * 0.8) * 0.04, gx: 0, gy: 0, lift: m === 'aplaudir' ? 1 : 0.25, squint: m === 'aplaudir' ? 0.4 : 0, talk: m === 'aplaudir' || m === 'apontar' ? (m === 'apontar' ? 1 : 2) : 0, arch: 0.1 });
        Object.assign(to, { lean: 0.02 + k * 0.05, twist: 0 });
      }
      if (api.olhar) { // vira a cabeça para quem está falando
        const alvo = Math.atan2(api.olhar.x - root.position.x, api.olhar.z - root.position.z) - root.rotation.y, giro = Math.max(-1.05, Math.min(1.05, Math.atan2(Math.sin(alvo), Math.cos(alvo))));
        Object.assign(to, { yaw: giro * 0.85, twist: giro * 0.22, gx: giro * 0.2, gy: 0, pitch: 0.02 + (to.pitch < 0.1 ? to.pitch * 0.3 : 0) });
      }
      torso.position.set(0, 0.56 + dy, -0.03);
      if (objeto) objeto.visible = api.sentado && !['digitar', 'falar'].includes(api.mode) && !(look.mao === 'celular' && api.mode !== 'celular');
      for (const k in now) now[k] = damp(now[k], to[k], k[0] === 'g' ? 11 : 4.2, dt);

      torso.rotation.set(now.lean, now.twist, Math.sin(t * 0.6) * 0.012, 'YXZ'); torso.scale.set(altura, altura * (1 + Math.sin(t * 1.7) * 0.004), altura * (1 + Math.sin(t * 1.7) * 0.012)); torso.updateMatrix();
      for (const a of arms) { for (const k of ['x', 'y', 'z']) { a.pos[k] = damp(a.pos[k], a.target[k], 6, dt); a.dir[k] = damp(a.dir[k], a.dirT[k], 6, dt); a.up[k] = damp(a.up[k], a.upT[k], 6, dt); } a.dir.normalize(); solve(a); }
      head.rotation.set(now.pitch - now.lean, now.yaw - now.twist, now.tilt, 'YXZ');
      const k = t % 4.1, blink = k < 0.16 ? Math.sin((k / 0.16) * Math.PI) : 0, down = now.gy * 0.9;
      for (const e of eyes) { e.globe.rotation.set(now.gy, now.gx, 0); e.upper.rotation.x = mix(-0.5 - abre * 0.2 + down + now.squint * 0.16, 0.5, blink); e.lower.rotation.x = 0.4 + abre * 0.12 - Math.max(0, now.squint) * 0.14; }
      brows.forEach((b, i) => { b.position.y = now.lift * 0.0055 + (i ? now.arch * 0.0062 : -now.arch * 0.0022); b.position.z = -b.position.y * 0.4; }); // uma sobrancelha sobe mais que a outra
      mouth(now.talk > 1.4 || (now.talk > 0.5 && Math.sin(t * 11) + Math.sin(t * 6.3) > -0.35));
    },
  };
  // botões, anéis e outras miudezas não projetam sombra visível; de longe, nem aparecem
  root.traverse((o) => { if (!o.isMesh && o.children.length > 1) fundir(o); });
  const trocas = [], miudos = []; let longe = false;
  root.traverse((o) => {
    if (!o.isMesh) return; if (o.geometry.userData.leve) trocas.push({ o, cheia: o.geometry, leve: o.geometry.userData.leve });
    if (!o.frustumCulled) return; o.geometry.computeBoundingSphere(); const r = o.geometry.boundingSphere.radius; if (r < 0.06 || o.userData.miudo) o.castShadow = false; if (r < 0.016 || o.userData.miudo) miudos.push(o);
  });
  /** de longe usa as malhas leves; de perto, as completas */
  api.afastar = (altura) => { const sim = altura < 170; feicoes.visible = altura > 80; api.miniatura = !feicoes.visible; if (sim === longe) return; longe = sim; for (const { o, cheia, leve } of trocas) o.geometry = sim ? leve : cheia; for (const o of miudos) o.visible = !sim; };
  /** o que o boneco modelado precisa para repetir os gestos (ver boneco.js) */
  api.juntas = { torso, arms, legs, now, quadril, eyes, get objeto() { return objeto; }, blink: (t) => { const k = t % 4.1; return k < 0.16 ? Math.sin((k / 0.16) * Math.PI) : 0; } };
  /** recebe as malhas completas, que são baixadas depois que a cena abre */
  api.completar = (geos) => { for (const x of trocas) { const { ordem, prepara } = x.leve.userData, g = geos[ordem]; if (!g) continue; prepara?.(g); x.cheia = g; if (!longe) x.o.geometry = g; } };
  return api;
}
