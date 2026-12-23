// Sala de reunião em primeira pessoa. A luz foi calculada no Blender (modelagem/sala) e vem pronta em imagens;
// aqui ficam a câmera na altura dos olhos, a porta, a Lia e a apresentação na TV.
import * as THREE from 'three';
import gsap from 'gsap';
import { vestir, carregarBoneco, leitorGLTF } from './boneco.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), LUZ_MAX = 4;
/** do Blender (x, y, z para cima) para cá */
const B = (x, y, z) => V(x, z, -y);
// lugares onde o visitante pode ficar: olho e para onde olha ao chegar
export const LUGARES = {
  porta: { olho: B(-2.62, 1.78, 1.56), mira: B(0, 1.52, 1.42), oculto: true },
  entrada: { nome: 'Entrada', olho: B(0.62, 1.1, 1.6), mira: B(5.5, 2.35, 1.28) },
  assento: { nome: 'Sentar à mesa', olho: B(1.72, 2.2, 1.2), mira: B(6.0, 2.35, 1.3), senta: true },
  estante: { nome: 'Perto da estante', olho: B(2.5, 3.72, 1.6), mira: B(5.4, 2.6, 1.3) },
  tela: { nome: 'Perto da TV', olho: B(5.15, 3.62, 1.6), mira: B(5.75, 1.6, 1.38) },
};
const RAPIDO = 1.6; // metros por segundo

function tela() { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return { c, g: c.getContext('2d'), t }; }
/** quebra o texto na largura pedida e devolve a altura usada */
function escrever(g, texto, x, y, larg, alt) { let linha = ''; for (const p of texto.split(' ')) { const nova = linha ? `${linha} ${p}` : p; if (g.measureText(nova).width > larg && linha) { g.fillText(linha, x, y); y += alt; linha = p; } else linha = nova; } g.fillText(linha, x, y); return y + alt; }

export async function createSala({ renderer, base, look, criar, calmo, leve }) {
  const s = new THREE.Scene(); s.background = new THREE.Color('#dcebf5');
  const cam = new THREE.PerspectiveCamera(62, 1, 0.05, 40); cam.rotation.order = 'YXZ';
  const img = new THREE.TextureLoader(), tex = (n, cor, rep) => img.loadAsync(`${base}modelos/sala/${n}.webp`).then((t) => { t.colorSpace = cor ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; } else t.channel = 1; t.flipY = false; return t; });
  const [gltf, boneco, la, lm, pc, pn, cc, cn, co, pa, te] = await Promise.all([leitorGLTF().loadAsync(`${base}modelos/sala.glb`), carregarBoneco(`${base}modelos/lia.glb`), tex('luz_arq', true), tex('luz_mov', true), tex('piso_cor', true, true), tex('piso_nor', false, true), tex('carvalho_cor', true, true), tex('carvalho_nor', false, true), tex('couro_nor', false, true), tex('parede_nor', false, true), tex('tecido_nor', false, true)]);
  const DEF = { piso: { map: pc, normalMap: pn, roughness: 0.34 }, carvalho: { map: cc, normalMap: cn, roughness: 0.44 }, couro: { normalMap: co, roughness: 0.46 }, parede: { normalMap: pa, roughness: 0.92 }, tecido: { normalMap: te, roughness: 1 }, liso: { roughness: 0.48 }, fosco: { roughness: 0.9 }, metal: { roughness: 0.2, metalness: 1 } };
  const luzes = { sala_arq: la, sala_mov: lm }, feitos = {}, assados = [], pecas = {};
  /** a sala não recebe as luzes da cena, que são só para a Lia: a luz dela já está na imagem */
  const semLuz = (m) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/NUM_(DIR|SPOT|POINT|RECT_AREA|HEMI)_LIGHTS/g, '0')).replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace(/iblIrradiance \+= getIBLIrradiance\([^;]*;/, '')); }; m.customProgramCacheKey = () => 'assado'; return m; };
  function material(nome, dono) {
    const k = `${nome}|${dono}`; if (feitos[k]) return feitos[k];
    if (nome === 'luz') return (feitos[k] = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    if (nome === 'fora') return (feitos[k] = new THREE.MeshBasicMaterial({ color: '#dcebf5' }));
    const d = DEF[nome] ?? DEF.liso, m = new THREE.MeshStandardMaterial({ vertexColors: true, ...d }); if (m.normalMap) m.normalScale.setScalar(nome === 'parede' ? 0.5 : 0.75);
    if (luzes[dono]) { m.lightMap = luzes[dono]; m.lightMapIntensity = Math.PI * LUZ_MAX; semLuz(m); assados.push(m); }
    return (feitos[k] = m);
  }
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (!o.isMesh) return; const dono = o.name.startsWith('sala_') ? o.name.replace(/_\d+$/, '') : o.parent.name; pecas[dono] ??= o.name === dono ? o : o.parent; o.material = material(o.material.name, dono); });
  s.add(gltf.scene); const porta = pecas.sala_porta, folha = pecas.sala_tela;

  // ---------- TV ----------
  const tv = tela(); folha.material = new THREE.MeshBasicMaterial({ map: tv.t, toneMapped: false });
  const fonte = (p, t) => `${p} ${t}px 'Gabarito Variable', sans-serif`, COR = { fundo: '#16302e', creme: '#fbf4e6', mostarda: '#eeb02f', claro: '#a9c4be' };
  function pintarTV(q, i, total) {
    const { g } = tv; g.fillStyle = COR.fundo; g.fillRect(0, 0, 1280, 720); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = COR.mostarda; g.font = fonte(600, 30); g.fillText(q.sobre, 90, 128); g.fillStyle = COR.creme; g.font = fonte(700, 76); let y = escrever(g, q.titulo, 88, 222, 1080, 84) + 18;
    if (q.itens) q.itens.forEach(([a, b]) => { g.fillStyle = COR.mostarda; g.beginPath(); g.roundRect(90, y - 30, 12, 62, 4); g.fill(); g.fillStyle = COR.creme; g.font = fonte(600, 36); g.fillText(a, 126, y - 2); g.fillStyle = COR.claro; g.font = fonte(400, 29); g.fillText(b, 126, y + 34); y += 92; });
    else if (q.texto) { g.fillStyle = COR.claro; g.font = fonte(400, 38); escrever(g, q.texto, 90, y + 14, 1020, 52); }
    g.fillStyle = COR.creme; g.font = fonte(700, 34); g.fillText('off.ice', 90, 668); for (let k = 0; k < total; k++) { g.fillStyle = k === i ? COR.mostarda : '#3d5a56'; g.beginPath(); g.arc(1190 - (total - 1 - k) * 30, 656, 8, 0, 7); g.fill(); }
    tv.t.needsUpdate = true;
  }

  // ---------- reflexos: a própria sala, vista do meio dela ----------
  const cubo = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }), olhoCubo = new THREE.CubeCamera(0.1, 30, cubo), pm = new THREE.PMREMGenerator(renderer);
  function refletir() {
    const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; olhoCubo.position.copy(B(3.9, 2.2, 1.55)); if (pessoa) pessoa.root.visible = false; olhoCubo.update(renderer, s); renderer.toneMapping = tm; if (pessoa) pessoa.root.visible = true;
    const e = pm.fromCubemap(cubo.texture).texture; s.environment = e; s.environmentIntensity = 1;
  }

  // ---------- Lia ----------
  let pessoa = null; const lugarLia = B(5.52, 1.52, 0);
  { const ficha = { ...look, emPe: true, posto: { x: lugarLia.x, z: lugarLia.z, giro: -Math.PI / 2 - 0.08, lado: 1 } }; pessoa = criar(ficha); vestir(pessoa, boneco); pessoa.sentado = false; pessoa.mode = 'ouvir'; s.add(pessoa.root); }
  const chave = new THREE.SpotLight('#ffe0bd', 26, 9, 0.62, 0.7, 2); chave.position.copy(B(3.7, 2.2, 2.75)); chave.target.position.copy(B(5.52, 1.52, 1.2)); chave.castShadow = !leve; chave.shadow.mapSize.set(1024, 1024); chave.shadow.bias = -0.0006; chave.shadow.normalBias = 0.01; chave.shadow.radius = 4; s.add(chave, chave.target);
  const contra = new THREE.PointLight('#ffc58a', 1.3, 3, 2); contra.position.copy(B(6.1, 1.5, 2.0)); s.add(contra);
  const mancha = document.createElement('canvas'); mancha.width = mancha.height = 128; { const g = mancha.getContext('2d'), k = g.createRadialGradient(64, 64, 4, 64, 64, 64); k.addColorStop(0, 'rgba(0,0,0,.62)'); k.addColorStop(0.5, 'rgba(0,0,0,.28)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); }
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(mancha), transparent: true, depthWrite: false })); sombra.position.copy(lugarLia).setY(0.012); s.add(sombra);

  // ---------- câmera ----------
  const olhar = { giro: 0, alt: 0, vg: 0, va: 0 }, estado = { lugar: 'porta', dentro: false, andando: false, aberta: false }; let voo = null, preso = null;
  const angulos = (de, para) => { const d = para.clone().sub(de); return { giro: Math.atan2(-d.x, -d.z), alt: Math.atan2(d.y, Math.hypot(d.x, d.z)) }; };
  const perto = (a, b) => b + Math.atan2(Math.sin(a - b), Math.cos(a - b)); // o giro equivalente mais próximo
  const miraDe = (l) => (l.oculto && cam.aspect < 0.8 ? B(0, 1.2, 1.32) : l.mira); // no celular, a porta fica no centro
  function por(lugar) { const l = LUGARES[lugar], a = angulos(l.olho, miraDe(l)); cam.position.copy(l.olho); Object.assign(olhar, { ...a, vg: 0, va: 0 }); estado.lugar = lugar; aplicar(); }
  function aplicar() { cam.rotation.set(olhar.alt, olhar.giro, 0); }
  function medir(w, h) { cam.aspect = w / h; cam.fov = w / h < 0.8 ? 73 : w / h < 1.25 ? 70 : 60; cam.updateProjectionMatrix(); }
  /** vai até um lugar passando pelos pontos do caminho, sem atravessar a mesa */
  const LIGA = { entrada: ['assento', 'estante'], assento: ['entrada', 'estante'], estante: ['entrada', 'assento', 'tela'], tela: ['estante'] };
  function caminho(de, para) { const fila = [[de]], vistos = new Set([de]); while (fila.length) { const c = fila.shift(), u = c.at(-1); if (u === para) return c.slice(1); for (const n of LIGA[u] ?? []) if (!vistos.has(n)) { vistos.add(n); fila.push([...c, n]); } } return [para]; }
  function andar(para, { aoChegar } = {}) {
    if (estado.andando || para === estado.lugar) return; voo?.kill(); const rota = estado.lugar === 'porta' ? ['porta', para] : [estado.lugar, ...caminho(estado.lugar, para)];
    if (calmo) { por(para); aoChegar?.(); return; }
    const pts = rota.map((n) => LUGARES[n].olho.clone()); pts[0].copy(cam.position); if (rota[0] === 'porta') pts.splice(1, 0, B(-0.55, 1.13, 1.6), B(0.15, 1.1, 1.6)); if (rota.includes('assento')) { const i = pts.length - rota.length + rota.indexOf('assento'), m = B(1.0, 2.2, 1.6); i === pts.length - 1 ? pts.splice(i, 0, m) : i === 0 ? pts.splice(1, 0, m) : null; }
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = c.getLength(), fim = angulos(LUGARES[para].olho, LUGARES[para].mira), de = { ...olhar }, st = { t: 0 }, alvo = V(); estado.andando = true; olhar.vg = olhar.va = 0; fim.giro = perto(fim.giro, de.giro);
    voo = gsap.to(st, { t: 1, duration: Math.min(6, Math.max(1.4, L / RAPIDO)), ease: 'sine.inOut', onUpdate() {
      c.getPointAt(st.t, cam.position); cam.position.y += Math.sin(st.t * L * 4.4) * 0.011 * Math.sin(Math.PI * st.t); // passo
      const k = THREE.MathUtils.smoothstep(st.t, 0, 1); c.getPointAt(Math.min(1, st.t + 0.12), alvo); olhar.giro = THREE.MathUtils.lerp(de.giro, fim.giro, k); olhar.alt = THREE.MathUtils.lerp(de.alt, fim.alt, k); aplicar();
    }, onComplete() { estado.andando = false; estado.lugar = para; aoChegar?.(); } });
  }
  function abrirPorta(sim, dur = 1.5) { estado.aberta = sim; return gsap.to(porta.rotation, { y: sim ? 1.72 : 0, duration: calmo ? 0 : dur, ease: 'power2.inOut' }); }
  /** arrastar para olhar em volta */
  const ini = { x: 0, y: 0, g: 0, a: 0, t: 0 };
  const ponteiro = {
    down(e) { if (estado.andando) return; preso = e.pointerId; Object.assign(ini, { x: e.clientX, y: e.clientY, g: olhar.giro, a: olhar.alt }); olhar.vg = olhar.va = 0; },
    move(e) { if (preso !== e.pointerId || estado.andando) return; const k = THREE.MathUtils.degToRad(cam.fov) / innerHeight, g = ini.g + (e.clientX - ini.x) * k, a = ini.a + (e.clientY - ini.y) * k; olhar.vg = g - olhar.giro; olhar.va = a - olhar.alt; olhar.giro = g; olhar.alt = a; },
    up() { preso = null; },
  };
  const girar = (dg, da) => { if (!estado.andando) { olhar.vg += dg; olhar.va += da; } };

  let t = 2;
  function update(dt, real) {
    t += dt;
    if (!estado.andando) {
      if (preso === null) { olhar.giro += olhar.vg; olhar.alt += olhar.va; const f = Math.exp(-6 * real); olhar.vg *= f; olhar.va *= f; }
      olhar.alt = THREE.MathUtils.clamp(olhar.alt, -0.75, 0.6);
      if (estado.lugar === 'porta') { const m = angulos(LUGARES.porta.olho, miraDe(LUGARES.porta)); olhar.giro = m.giro + THREE.MathUtils.clamp(olhar.giro - m.giro, -0.5, 0.5); }
      aplicar();
    }
    pessoa.olhar = estado.dentro ? { x: cam.position.x, z: cam.position.z } : null; pessoa.update(t, dt);
  }
  const pontos = () => Object.entries(LUGARES).filter(([n, l]) => !l.oculto && LIGA[estado.lugar]?.includes(n)).map(([n, l]) => ({ id: n, nome: l.nome, at: l.olho.clone().setY(l.senta ? 0.86 : 0.02) }));
  por('porta'); return { scene: s, cam, estado, pessoa, medir, por, andar, abrirPorta, pintarTV, refletir, update, ponteiro, girar, pontos, olhar, render: () => renderer.render(s, cam) };
}
