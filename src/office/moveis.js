// Kit de móveis modelado no Blender (modelagem/moveis). Cada peça é chamada pelo nome e pode receber até três cores.
import * as THREE from 'three';
import { leitorGLTF } from './boneco.js';

const pasta = `${import.meta.env?.BASE_URL ?? "/"}modelos/`, kit = new Map(), prontas = new Map(), materiais = {}, texturas = {};
export let sombraChao = null;
/** sem textura, a cor é toda dos vértices; cor e relevo dizem quais imagens usar */
const ACABAMENTOS = {
  liso: { roughness: 0.45 }, fosco: { roughness: 0.88 }, metal: { roughness: 0.3, metalness: 0.85, envMapIntensity: 1.5 }, folha: { roughness: 0.6, side: THREE.DoubleSide }, madeira: { roughness: 0.52, cor: 'madeira', relevo: 'madeira' },
  tecido: { roughness: 0.95, relevo: 'tecido', forca: 0.8 }, couro: { roughness: 0.5, relevo: 'couro', forca: 0.6 }, pedra: { roughness: 0.38, cor: 'pedra', relevo: 'pedra', forca: 0.6 }, luz: { basico: true },
};
/** pisos por setor: metros que cada imagem cobre */
const PISOS = { tabua: { metros: [3.2, 1.6], roughness: 0.5, forca: 0.7 }, carpete: { metros: [1, 1], roughness: 1, forca: 0.9 }, pedra: { metros: [1.2, 1.2], roughness: 0.35, forca: 0.7 }, porcelanato: { metros: [0.8, 0.8], roughness: 0.28, forca: 0.8 } };

const imagem = async (nome, cor) => { const t = await new THREE.TextureLoader().loadAsync(`${pasta}moveis/${nome}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = false; if (cor) t.colorSpace = THREE.SRGBColorSpace; return t; };
let carga = null;
/** baixa o kit uma vez só */
export const carregarMoveis = () => (carga ??= (async () => {
  const nomes = ['madeira_cor', 'madeira_nor', 'tecido_nor', 'couro_nor', 'pedra_cor', 'pedra_nor', 'tabua_cor', 'tabua_nor', 'carpete_cor', 'carpete_nor', 'porcelanato_cor', 'porcelanato_nor', 'sombra'];
  const [{ scene }, ...imgs] = await Promise.all([leitorGLTF().loadAsync(`${pasta}moveis.glb`), ...nomes.map((n) => imagem(n, n.endsWith('_cor')))]); nomes.forEach((n, i) => { texturas[n] = imgs[i]; });
  sombraChao = texturas.sombra; sombraChao.wrapS = sombraChao.wrapT = THREE.ClampToEdgeWrapping;
  for (const [n, { cor, relevo, forca = 1, basico, ...resto }] of Object.entries(ACABAMENTOS)) { const m = materiais[n] = basico ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, ...resto, map: cor ? texturas[`${cor}_cor`] : null, normalMap: relevo ? texturas[`${relevo}_nor`] : null }); if (relevo) m.normalScale.setScalar(forca); }
  scene.traverse((o) => { if (!o.isMesh) return; let p = o; while (p.parent !== scene && p.parent) p = p.parent; if (!kit.has(p.name)) kit.set(p.name, []); const [nome, vaga] = nomeDe(o.material.name); kit.get(p.name).push({ geo: o.geometry, nome, vaga }); });
})());
const nomeDe = (n) => { const m = /^(\w+?)[._]?([abc])?$/.exec(n); return ACABAMENTOS[n] ? [n, null] : [m[1], m[2] ?? null]; };

const tom = new THREE.Color();
/** a cor da peça entra nos vértices, por cima da sombra já calculada; a mesma combinação é reaproveitada */
function pintar(peca, i, cor) {
  const k = `${peca}|${i}|${cor}`; if (prontas.has(k)) return prontas.get(k);
  const { geo } = kit.get(peca)[i], g = new THREE.BufferGeometry(), c = geo.attributes.color, n = c.count, K = new Float32Array(n * 3), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); tom.set(cor ?? '#ffffff');
  const { position, normal, uv } = geo.attributes;
  for (let j = 0; j < n; j++) { K[j * 3] = c.getX(j) * tom.r; K[j * 3 + 1] = c.getY(j) * tom.g; K[j * 3 + 2] = c.getZ(j) * tom.b; P[j * 3] = position.getX(j); P[j * 3 + 1] = position.getY(j); P[j * 3 + 2] = position.getZ(j); N[j * 3] = normal.getX(j); N[j * 3 + 1] = normal.getY(j); N[j * 3 + 2] = normal.getZ(j); if (uv) { U[j * 2] = uv.getX(j); U[j * 2 + 1] = uv.getY(j); } }
  for (const [nome, v, t] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', K, 3]]) g.setAttribute(nome, new THREE.BufferAttribute(v, t)); g.setIndex(geo.index); prontas.set(k, g); return g;
}
/** põe uma peça do kit na cena. cores: { a, b, c } para as partes que aceitam cor */
export function movel(pai, nome, x = 0, y = 0, z = 0, giro = 0, cores = {}, escala = 1) {
  if (!kit.has(nome)) throw new Error(`móvel desconhecido: ${nome}`);
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = giro; g.scale.setScalar(escala); pai.add(g);
  kit.get(nome).forEach(({ nome: m, vaga }, i) => { const o = new THREE.Mesh(pintar(nome, i, vaga ? cores[vaga] ?? '#34373a' : null), materiais[m]); o.castShadow = o.receiveShadow = m !== 'luz'; g.add(o); });
  return g;
}

/** multiplica a cor do chão pela sombra de contato calculada no Blender (cobre a sala inteira, vista de cima) */
export function comSombra(m, { x0, x1, z0, z1 }) {
  const u = { value: sombraChao }, area = { value: new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)) };
  m.onBeforeCompile = (s) => {
    s.uniforms.sombraChao = u; s.uniforms.areaChao = area;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vChao;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvChao = (modelMatrix * vec4(position, 1.0)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vChao; uniform sampler2D sombraChao; uniform vec4 areaChao;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= texture2D(sombraChao, (vChao - areaChao.xy) * areaChao.zw).r;');
  };
  m.customProgramCacheKey = () => 'chao'; return m;
}
const feitos = new Map();
/** piso de um setor, com a textura em tamanho real */
export function piso(pai, tipo, [x0, x1, z0, z1], cor, sala, y = 0.004) {
  const { metros: [mx, mz], forca, roughness } = PISOS[tipo], k = `${tipo}|${cor}`;
  if (!feitos.has(k)) { const m = new THREE.MeshStandardMaterial({ color: cor, map: texturas[`${tipo}_cor`], normalMap: texturas[`${tipo}_nor`], roughness }); m.normalScale.setScalar(forca); feitos.set(k, comSombra(m, sala)); }
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / mx, p.getZ(i) / mz);
  const o = new THREE.Mesh(g, feitos.get(k)); o.receiveShadow = true; pai.add(o); return o;
}
