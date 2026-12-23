// Boneco modelado no Blender (pasta modelagem): malha única com esqueleto e expressões.
// Cada pessoa tem duas versões: a leve, que abre com a cena, e a completa, que só é baixada quando alguém chega perto.
// Os gestos continuam em person.js. Aqui cada quadro leva mãos, pés, tronco e olhar de lá para os ossos daqui.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const { damp, clamp } = THREE.MathUtils, v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const DEDOS = ['index', 'middle', 'ring', 'pinky'];

/** rotação que leva o par (direção, eixo) de repouso para o par novo */
const base = (() => { const x = v(), y = v(), z = v(); return (m, dir, eixo) => { x.copy(dir).normalize(); y.copy(eixo).addScaledVector(x, -x.dot(eixo)).normalize(); z.crossVectors(x, y); return m.makeBasis(x, y, z); }; })();
const Ma = new THREE.Matrix4(), Mb = new THREE.Matrix4();
const giro = (q, d0, e0, d1, e1) => q.setFromRotationMatrix(base(Ma, d1, e1).multiply(base(Mb, d0, e0).transpose()));

function acabamento(m) {
  if (m.map) { m.map.anisotropy = 8; } if (m.normalMap) m.normalMap.anisotropy = 8;
  if (m.name === 'pele') { const n = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(n, m); Object.assign(n, { sheen: 0.3, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffb79c'), specularIntensity: 0.5 }); n.normalScale.setScalar(0.6); return n; }
  if (m.name === 'olho') { const n = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(n, m); Object.assign(n, { roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6 }); return n; }
  if (m.name === 'cabelo') { const n = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(n, m); Object.assign(n, { side: THREE.DoubleSide, roughness: 0.55, specularIntensity: 0.55 }); return n; }
  if (m.name === 'cilio' || m.name.startsWith('m_')) m.side = THREE.DoubleSide;
  return m;
}

/** quem é mais alto na ficha é mais alto na cena; todos os modelos têm a altura de olhos da Lia */
const escalaDe = (look) => 1.045 * (1 + 0.055 * (look?.corpo?.altura ?? 0)) * (look && !look.corpo?.busto ? 1.065 : 1);

// texturas: os tecidos e os fios são os mesmos para todos; pele e olhos, de cada um
const pasta = `${import.meta.env?.BASE_URL ?? "/"}modelos/pessoas/`, comuns = new Map(), imagens = new THREE.TextureLoader();
const textura = async (nome, cor, repete) => { const t = await imagens.loadAsync(`${pasta}${nome}.webp`); t.flipY = false; t.anisotropy = 8; if (cor) t.colorSpace = THREE.SRGBColorSpace; if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const comum = (nome, cor) => { if (!comuns.has(nome)) comuns.set(nome, textura(nome, cor, true).catch((e) => { comuns.delete(nome); throw e; })); return comuns.get(nome); };
const RELEVO = { linho: 0.8, jeans: 0.9, lona: 0.8, malha: 0.5, cabelo: 1 };
async function pintar(m, id, leve) {
  m.color.setRGB(1, 1, 1);
  if (m.name === 'pele') { if (leve) { m.map = await textura(`${id}-longe`, true); m.roughness = 0.6; m.metalness = 0; } else { let orm; [m.map, m.normalMap, orm] = await Promise.all([textura(`${id}-pele`, true), textura(`${id}-nor`), textura(`${id}-orm`)]); m.roughnessMap = orm; m.roughness = 1; m.metalness = 0; } }
  else if (m.name === 'olho') m.map = await textura(`${id}-olho`, true);
  else if (m.name === 'cores') m.roughness = 0.8;
  else { const n = m.name.replace('m_', ''); if (RELEVO[n]) { [m.map, m.normalMap] = await Promise.all([comum(`${n}-cor`, true), comum(`${n}-nor`)]); m.normalScale.setScalar(RELEVO[n]); } }
}

let leitor = null;
export const leitorGLTF = () => (leitor ??= new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(`${import.meta.env.BASE_URL}draco/`)));
const SEM_COR = ['dente', 'nucleo', 'cilio'];
/** url do modelo; com id, as texturas vêm da pasta de pessoas */
export async function carregarBoneco(url, id = null, leve = false) {
  const { scene } = await leitorGLTF().loadAsync(url), feitos = new Map(), malhas = []; scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (o.isMesh) malhas.push(o); });
  if (id) await Promise.all([...new Set(malhas.map((o) => o.material))].map((m) => (SEM_COR.includes(m.name) ? null : pintar(m, id, leve))));
  for (const o of malhas) { if (!feitos.has(o.material)) feitos.set(o.material, leve ? Object.assign(o.material, { side: o.material.name === 'cores' ? THREE.DoubleSide : THREE.FrontSide }) : acabamento(o.material)); o.material = feitos.get(o.material); o.castShadow = !['cilio', 'olho', 'dente', 'lingua'].includes(o.material.name); o.receiveShadow = true; o.frustumCulled = false; }
  return scene;
}
export const carregarLeve = (id) => carregarBoneco(`${pasta}${id}-leve.glb`, id, true);
/** a Lia completa é um arquivo só, com as texturas dentro */
export const carregarCompleto = (id) => (id === 'lia' ? carregarBoneco(`${import.meta.env.BASE_URL}modelos/lia.glb`) : carregarBoneco(`${pasta}${id}.glb`, id));
function soltar(cena) { const divididas = new Set(); for (const p of comuns.values()) p.then((t) => divididas.add(t)); Promise.resolve().then(() => cena.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); o.skeleton?.dispose(); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (o.material[k] && !divididas.has(o.material[k])) o.material[k].dispose(); o.material.dispose(); })); }

/** veste a pessoa com o boneco: os gestos dela passam a mover o esqueleto. Vestir de novo troca o boneco */
export function vestir(pessoa, cena) {
  if (!pessoa.boneco) {
    // esconde o corpo antigo, mas deixa o que está na mão
    const segura = new Set(); pessoa.juntas.objeto?.traverse((o) => segura.add(o)); pessoa.root.traverse((o) => { if (o.isMesh && !segura.has(o)) o.layers.disable(0); });
    const antes = pessoa.update; pessoa.update = (t, dt) => { antes(t, dt); pessoa.boneco.seguir(pessoa.instante = t, dt); };
  }
  const b = articular(pessoa, cena); mostrar(pessoa, b); return b;
}
function mostrar(pessoa, b) { if (pessoa.boneco === b) return; if (pessoa.boneco) pessoa.boneco.corpo.visible = false; pessoa.boneco = b; b.corpo.visible = true; b.seguir(pessoa.instante ?? 0, 0.016); }

/** de longe, a versão leve; de perto, a completa. Só as usadas por último ficam na memória */
export function createDistancia({ limite = 6, aoTrocar } = {}) {
  const completas = new Map(), pedidos = new Set(); let fila = Promise.resolve();
  const id = (p) => (p.look.id === 'pessoa' ? 'lia' : p.look.id);
  function pedir(p) {
    if (pedidos.has(p) || completas.has(p) || (p.semCompleto ?? 0) > performance.now()) return p.pronta ?? Promise.resolve(false); pedidos.add(p);
    return (p.pronta = fila = fila.then(async () => {
      try { const cena = await carregarCompleto(id(p)), leve = p.leve, b = articular(p, cena); b.corpo.visible = false; p.leve = leve; completas.set(p, { b, cena, uso: performance.now() }); podar(p); return true; }
      catch (e) { console.warn(`modelo de ${p.look.nome}:`, e); p.semCompleto = performance.now() + 20000; return false; }
      finally { pedidos.delete(p); aoTrocar?.(); }
    }));
  }
  function podar(menos) { while (completas.size > limite) { const [p, x] = [...completas].filter(([q]) => q !== menos).sort((a, b) => a[1].uso - b[1].uso)[0]; if (p.boneco === x.b) mostrar(p, p.leve); x.b.corpo.removeFromParent(); soltar(x.cena); completas.delete(p); } }
  return {
    /** altura: tamanho da pessoa na tela, em pixels */
    ver(p, altura) { const c = completas.get(p), perto = altura > (p.boneco === c?.b ? 215 : 250); if (perto) { if (c) { c.uso = performance.now(); mostrar(p, c.b); } else pedir(p); } else if (p.leve) mostrar(p, p.leve); },
    pedir, completas,
  };
}

/** liga os ossos do modelo aos gestos da pessoa */
function articular(pessoa, cena) {
  const J = pessoa.juntas, ESCALA = escalaDe(pessoa.look), corpo = new THREE.Group(); corpo.scale.setScalar(ESCALA);
  const ossos = {}, malhas = []; cena.traverse((o) => { if (o.isBone) ossos[o.name] = o; if (o.isSkinnedMesh && o.morphTargetDictionary) malhas.push(o); });
  // repouso de cada osso, no espaço do boneco
  const p0 = {}, q0 = {}, R = {}, ordem = []; cena.updateMatrixWorld(true);
  for (const n in ossos) { p0[n] = ossos[n].getWorldPosition(v()); q0[n] = ossos[n].getWorldQuaternion(Q()); R[n] = Q(); }
  (function descer(o) { if (o.isBone) ordem.push(o); o.children.forEach(descer); })(cena);
  const raizQ = ordem[0].parent.getWorldQuaternion(Q()); // medido antes de entrar na cena: nem a escala nem a rotação da pessoa podem contar duas vezes
  corpo.add(cena);
  pessoa.root.add(corpo); ossos.head.scale.setScalar(1.13); // cabeça um pouco maior, como no estilo escolhido

  const W = {}, Wp = {}; for (const n in ossos) { W[n] = Q(); Wp[n] = v(); }
  const qi = Q(), t1 = v(), t2 = v(), t3 = v();
  /** aplica as rotações de R (no espaço do boneco) de um osso, dado o pai já resolvido */
  function pousar(n) {
    const o = ossos[n], pai = o.parent.isBone ? o.parent.name : null; W[n].copy(R[n]).multiply(q0[n]); o.quaternion.copy(qi.copy(pai ? W[pai] : raizQ).invert()).multiply(W[n]);
    if (pai) Wp[n].copy(p0[n]).sub(p0[pai]).applyQuaternion(R[pai]).add(Wp[pai]);
  }
  const E = new THREE.Euler(), eu = (q, x, y, z) => q.setFromEuler(E.set(x, y, z, 'YXZ'));
  const lados = [['r', -1], ['l', 1]].map(([l, s], i) => {
    const A = p0['upperarm_' + l], B = p0['lowerarm_' + l], C = p0['hand_' + l], d1 = B.clone().sub(A), d2 = C.clone().sub(B), dobra = d1.clone().cross(v(0, 0, 1)).normalize(), M1 = p0['middle_01_' + l], dm = M1.clone().sub(C), cima = p0['index_01_' + l].clone().sub(C).cross(p0['pinky_01_' + l].clone().sub(C)).normalize(); if (cima.y < 0) cima.negate();
    const a = p0['thigh_' + l], b = p0['calf_' + l], c = p0['foot_' + l];
    // eixo do cotovelo: perpendicular ao braço e à frente do corpo, para a articulação dobrar para dentro
    return { l, s, braco: J.arms[i], perna: J.legs[i], d1, d2, L1: d1.length(), L2: d2.length(), dobra, dm, cima, c1: b.clone().sub(a), c2: c.clone().sub(b), K1: b.distanceTo(a), K2: c.distanceTo(b), curl: 0.35, dedo: Object.fromEntries([...DEDOS, 'thumb'].map((d) => { const dir = p0[`${d}_02_${l}`].clone().sub(p0[`${d}_01_${l}`]).normalize(); return [d, d === 'thumb' ? cima.clone().cross(dm).normalize().multiplyScalar(s).lerp(dir.clone().cross(cima), 0.5).normalize() : cima.clone().cross(dir).normalize()]; })) };
  });
  /** duas alavancas: devolve o meio (cotovelo ou joelho) */
  function meio(de, ate, l1, l2, polo, fora) { t1.copy(ate).sub(de); const d = clamp(t1.length(), 0.05, l1 + l2 - 0.0015); t1.normalize(); ate.copy(de).addScaledVector(t1, d); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); t2.copy(polo).addScaledVector(t1, -polo.dot(t1)).normalize(); return fora.copy(de).addScaledVector(t1, x).addScaledVector(t2, h); }
  const alvo = v(), cot = v(), polo = v(), eixo = v(), ident = Q(), qMao = Q(), qa = Q(), qb = Q(), meioQuadril = p0.thigh_l.clone().add(p0.thigh_r).multiplyScalar(0.5), dif = meioQuadril.clone().sub(p0.pelvis), emPe = (lados[0].K1 + lados[0].K2) * 0.99 + 0.069 / ESCALA, desce = 0.886 - emPe * ESCALA, sorri = { v: 0.2 }, boca = { v: 0 };
  const forma = (n, x) => { for (const m of malhas) { const i = m.morphTargetDictionary[n]; if (i !== undefined) m.morphTargetInfluences[i] = x; } };

  function seguir(t, dt) {
    const N = J.now, sentado = pessoa.postura, hy = J.quadril.position.y / ESCALA;
    // tronco: a inclinação se espalha pela coluna
    const lean = N.lean, tw = N.twist, resp = Math.sin(t * 1.7) * 0.008;
    if (R.Root) { R.Root.identity(); W.Root.copy(q0.Root); Wp.Root.copy(p0.Root); ossos.Root.quaternion.copy(qi.copy(raizQ).invert()).multiply(q0.Root); }
    eu(R.pelvis, lean * 0.35 - 0.10 * sentado, tw * 0.25, 0); W.pelvis.copy(R.pelvis).multiply(q0.pelvis); const altura = THREE.MathUtils.lerp(emPe + hy - 0.979 / ESCALA, hy, sentado); // em pé, o quadril vai na altura das pernas de cada um
    Wp.pelvis.set(0, altura, -0.03 * sentado).sub(t3.copy(dif).applyQuaternion(R.pelvis));
    const pai = ossos.pelvis.parent; ossos.pelvis.position.copy(Wp.pelvis).sub(pai.isBone ? Wp[pai.name] : t3.set(0, 0, 0)).applyQuaternion(qi.copy(pai.isBone ? W[pai.name] : raizQ).invert()); ossos.pelvis.quaternion.copy(qi).multiply(W.pelvis);
    eu(R.spine_01, lean * 0.6 - 0.02 * sentado, tw * 0.5, 0); pousar('spine_01'); eu(R.spine_02, lean * 0.85 + 0.03 * sentado + resp, tw * 0.75, 0); pousar('spine_02'); eu(R.spine_03, lean + 0.02 * sentado - resp, tw, 0); pousar('spine_03');
    eu(R.head, N.pitch, N.yaw, N.tilt); R.neck_01.copy(R.spine_03).slerp(R.head, 0.45); pousar('neck_01'); pousar('head');
    eu(qa, N.gy * 0.8, N.gx, 0); for (const l of ['olho_l', 'olho_r']) { R[l].copy(R.head).multiply(qa); pousar(l); }
    for (const a of lados) {
      const { l, s, braco } = a, m = pessoa.mode;
      alvo.copy(braco.pos).addScaledVector(braco.dir, -0.088); if (braco.dir.y < -0.7) alvo.x += s * 0.035 * (1 - sentado); alvo.y -= desce * (1 - sentado); alvo.divideScalar(ESCALA);
      // clavícula acompanha um pouco o braço que sobe
      pousar.call(null, (R['clavicle_' + l].copy(R.spine_03), 'clavicle_' + l)); Wp['upperarm_' + l].copy(p0['upperarm_' + l]).sub(p0['clavicle_' + l]).applyQuaternion(R['clavicle_' + l]).add(Wp['clavicle_' + l]);
      const sobe = clamp((alvo.y - Wp['upperarm_' + l].y + 0.28) * 0.5, -0.13, 0.3), frente = clamp((alvo.z - Wp['upperarm_' + l].z) * 0.35, 0, 0.16); eu(qa, 0, -s * frente, s * sobe); R['clavicle_' + l].copy(R.spine_03).multiply(qa); pousar('clavicle_' + l);
      const om = Wp['upperarm_' + l].copy(p0['upperarm_' + l]).sub(p0['clavicle_' + l]).applyQuaternion(R['clavicle_' + l]).add(Wp['clavicle_' + l]);
      // braço solto ao lado do corpo: cai do ombro de cada um, sem ficar dobrado
      const solto = (1 - sentado) * THREE.MathUtils.smoothstep(-braco.dir.y, 0.6, 0.85); if (solto > 0) { const c = (a.L1 + a.L2) * 0.985; alvo.x += (om.x + s * 0.055 - alvo.x) * solto; const dz = alvo.z - om.z; alvo.y += (om.y - Math.sqrt(Math.max(0.01, c * c - dz * dz - 0.003)) - alvo.y) * solto; }
      polo.set(s * 0.45, -1, -0.35); meio(om, alvo, a.L1, a.L2, polo, cot);
      t1.copy(cot).sub(om); t2.copy(alvo).sub(cot); eixo.crossVectors(t1, t2); if (eixo.lengthSq() < 1e-7) eixo.set(-1, 0, 0); eixo.normalize();
      // no repouso, a palma olha para baixo e o cotovelo dobra para a frente: o eixo é o mesmo da base
      giro(R['upperarm_' + l], a.d1, a.dobra, t1, eixo); pousar('upperarm_' + l);
      giro(qa, a.d2, a.dobra, t2, eixo); giro(qMao, a.dm, a.cima, braco.dir, braco.up);
      // metade da torção da mão vai para o antebraço, como no corpo de verdade
      qb.copy(qMao).multiply(qi.copy(qa).invert()); t3.copy(t2).normalize(); const tor = 2 * Math.atan2(qb.x * t3.x + qb.y * t3.y + qb.z * t3.z, qb.w), tt = Math.atan2(Math.sin(tor), Math.cos(tor)); R['lowerarm_' + l].setFromAxisAngle(t3, tt * 0.5).multiply(qa); pousar('lowerarm_' + l);
      R['hand_' + l].copy(qMao); pousar('hand_' + l);
      const caneta = s < 0 && J.objeto?.visible, digita = m === 'digitar'; a.curl = damp(a.curl, caneta ? 0.85 : m === 'carregar' ? 0.7 : digita ? 0.34 : 0.26, 6, dt);
      DEDOS.forEach((d, i) => { let ang = 0; for (let k = 1; k < 4; k++) { ang += a.curl * (k === 1 ? 0.75 : 0.95) * (1 + (caneta ? 0.10 : 0.14) * i) + (digita && k === 1 ? Math.max(0, Math.sin(t * 11 + i * 2.1 + s)) * 0.16 : 0); const n = `${d}_0${k}_${l}`; R[n].copy(qMao).multiply(qi.setFromAxisAngle(a.dedo[d], ang)); pousar(n); } });
      for (let k = 1; k < 4; k++) { const n = `thumb_0${k}_${l}`; R[n].copy(qMao).multiply(qi.setFromAxisAngle(a.dedo.thumb, (caneta ? 0.30 : 0.12) * k)); pousar(n); }
      if (s < 0) braco.hand.position.copy(Wp['hand_' + l]).multiplyScalar(ESCALA);
      // perna
      const pe = a.perna, cx = Wp['thigh_' + l].copy(p0['thigh_' + l]).sub(p0.pelvis).applyQuaternion(R.pelvis).add(Wp.pelvis); alvo.copy(pe.pe); alvo.y = Math.max(0, pe.pe.y - 0.11) + 0.069; alvo.divideScalar(ESCALA); polo.set(s * 0.10, 0.25, 1); meio(cx, alvo, a.K1, a.K2, polo, cot);
      t1.copy(cot).sub(cx); t2.copy(alvo).sub(cot); eixo.set(1, 0, 0); giro(R['thigh_' + l], a.c1, eixo, t1, eixo); pousar('thigh_' + l); giro(R['calf_' + l], a.c2, eixo, t2, eixo); pousar('calf_' + l);
      R['foot_' + l].copy(qa.setFromEuler(pe.shoe.rotation)); pousar('foot_' + l); R['ball_' + l].copy(R['foot_' + l]); pousar('ball_' + l);
    }
    if (J.objeto && pessoa.mode === 'posar') J.objeto.visible = false;
    // rosto
    const fala = N.talk > 0.5 && N.talk <= 1.4, riso = N.talk > 1.4; boca.v = damp(boca.v, riso ? 0.2 : fala ? Math.max(0, Math.sin(t * 11) + Math.sin(t * 6.3)) * 0.24 : 0, 16, dt); sorri.v = damp(sorri.v, riso ? 0.72 : 0.16 + clamp(N.lift, 0, 1) * 0.2, 6, dt);
    const pis = J.blink(t); forma('piscar', Math.min(1, pis + Math.max(0, N.gy) * 0.55)); forma('apertar', clamp(N.squint, 0, 1) * 0.5 + (riso ? 0.25 : 0)); forma('abrirOlhos', clamp(-N.squint, 0, 1) * 0.6);
    forma('sorriso', sorri.v); forma('boca', boca.v); forma('sobE', clamp(N.lift * 0.45 + N.arch * 0.5, 0, 1)); forma('sobD', clamp(N.lift * 0.45, 0, 1));
  }
  return { corpo, seguir };
}
