// Página de trabalho: a Lia atual e a modelada no Blender, lado a lado, com os mesmos gestos.
import '@fontsource-variable/gabarito';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createPerson } from './person.js';
import { EQUIPE } from './team.js';
import { carregarBoneco, vestir } from './boneco.js';

const r = new THREE.WebGLRenderer({ antialias: true }); document.body.prepend(r.domElement); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
const s = new THREE.Scene(); s.background = new THREE.Color('#cfc9bf'); s.fog = new THREE.Fog('#cfc9bf', 5, 13); const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.42;
const key = new THREE.DirectionalLight('#ffe2b8', 2.1); key.position.set(3, 5, 4.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2.4, bottom: -1 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = 4; s.add(key, new THREE.HemisphereLight('#dceaf0', '#8a5a38', 0.55));
const chao = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d8d2c7', roughness: 0.95 })); chao.receiveShadow = true; s.add(chao);
const ficha = { ...EQUIPE[0], posto: { x: 0, z: 0, giro: 0, lado: 1 } }, duas = [createPerson(ficha), createPerson(ficha)], X = 0.62; duas.forEach((p, i) => { p.root.position.x = i ? X : -X; p.root.rotation.y = i ? -0.05 : 0.2; s.add(p.root); });
const banco = () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 40), new THREE.MeshStandardMaterial({ color: '#34373a', roughness: 0.7 })); m.castShadow = m.receiveShadow = true; const h = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.12, 0.42, 24), m.material); h.position.y = -0.24; m.add(h); return m; }, bancos = [banco(), banco()]; bancos.forEach((b, i) => { b.position.set(i ? X : -X, 0.46, -0.05); s.add(b); });
const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50), c = new OrbitControls(cam, r.domElement); c.enableDamping = true; c.minDistance = 0.6; c.maxDistance = 9;
const vistas = { Corpo: [[0, 0.82, 0.1], 4.9, 0.25], Rosto: [[0, 1.2, 0.05], 2.75, 0.1] }; let vista = 'Corpo', modo = 'posar', t = 2;
const ver = (n) => { vista = n; const [a, d, y] = vistas[n], k = Math.max(1, 1.55 / (innerWidth / innerHeight)); c.target.set(...a); if (duas[0].postura < 0.5) c.target.y += n === 'Rosto' ? 0.36 : 0.05; cam.position.copy(c.target).add(new THREE.Vector3(0, y, 1).normalize().multiplyScalar(d * k)); pintar(); };
const nav = document.querySelector('nav'), bs = []; const bt = (txt, on, fn) => { const b = document.createElement('button'); b.textContent = txt; b.onclick = fn; nav.append(b); bs.push([b, on]); }, pintar = () => bs.forEach(([b, on]) => b.setAttribute('aria-pressed', on()));
for (const n in vistas) bt(n, () => vista === n, () => ver(n));
const gesto = (m, pe = false, vel = 0) => () => { modo = m; duas.forEach((p) => { p.mode = m; p.sentado = !pe; p.velocidade = vel; }); bancos.forEach((b) => (b.visible = !pe)); setTimeout(() => ver(vista), pe === duas[0].postura < 0.5 ? 0 : 900); pintar(); };
for (const [n, m, pe, vel] of [['Sentada', 'posar'], ['Digitando', 'digitar'], ['Desenhando', 'desenhar'], ['Falando', 'falar'], ['Rindo', 'rir'], ['Em pé', 'ouvir', true], ['Andando', 'ouvirr', true, 1.15]]) bt(n, () => modo === m, gesto(m, pe, vel));
function medir() { r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); ver(vista); } addEventListener('resize', medir);
const rel = new THREE.Timer(); gesto('posar')(); medir();
r.setAnimationLoop((n) => { rel.update(n); const dt = Math.min(0.05, rel.getDelta()); t += dt; duas.forEach((p) => p.update(t, dt)); c.update(); r.render(s, cam); });
vestir(duas[1], await carregarBoneco(`/modelos/lia.glb?${Date.now()}`)); document.body.classList.add('pronto');
window.__c = { duas, cam, c, r, s, gesto, ver, passo: (n) => { for (let i = 0; i < n; i++) { t += 1 / 30; duas.forEach((p) => p.update(t, 1 / 30)); } } };
