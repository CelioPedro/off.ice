import * as THREE from 'three';
import { C, STATUS, mat, canvasTexture } from './materials.js';
import { add, box, ball, cyl } from './room.js';

const damp = THREE.MathUtils.damp;
const v = (x, y, z) => new THREE.Vector3(x, y, z);

const TOPOS = {
  lasca: (b, ice) => { add(b, box(0.2, 0.14, 0.2, 0.05), ice, 0.1, 0.04, -0.04, 0.1, 0.5, 0.15); },
  balao: (b, ice, tinta) => { // balão de conversa
    add(b, box(0.28, 0.18, 0.08, 0.06), tinta, 0.04, 0.15, 0); add(b, new THREE.ConeGeometry(0.04, 0.09, 4), tinta, -0.04, 0.045, 0, Math.PI, 0.4, 0.3);
    for (const x of [-0.07, 0, 0.07]) add(b, ball(0.017, 10), mat(C.tinta, 0.5), 0.04 + x, 0.15, 0.042);
  },
  lampada: (b, ice, tinta) => {
    add(b, cyl(0.05, 0.055, 0.07, 20), mat(C.metal, 0.35, 0.6), 0, 0.03, 0); add(b, ball(0.105, 24), tinta, 0, 0.155, 0); add(b, cyl(0.07, 0.048, 0.06, 20), tinta, 0, 0.075, 0);
  },
  engrenagem: (b, ice, tinta) => {
    const g = new THREE.Group(); g.position.set(0, 0.12, 0); g.rotation.x = Math.PI / 2; b.add(g); add(g, new THREE.TorusGeometry(0.085, 0.034, 12, 28).rotateX(Math.PI / 2), tinta);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; add(g, box(0.05, 0.06, 0.05, 0.012), tinta, Math.cos(a) * 0.125, 0, Math.sin(a) * 0.125, 0, -a); } return g;
  },
  sinal: (b, ice, tinta) => { // antena com ondas
    add(b, cyl(0.014, 0.018, 0.17, 10), mat(C.tinta, 0.5), 0, 0.08, 0); add(b, ball(0.045, 16), tinta, 0, 0.18, 0);
    for (const s of [0, Math.PI]) for (const r of [0.1, 0.155]) add(b, new THREE.TorusGeometry(r, 0.015, 8, 20, 1.5), tinta, 0, 0.18, 0, 0, 0, s - 0.75);
  },
};
let brilhoNoPiso = null;

/** Um cubo de gelo flutuante. A cor do anel e do rosto é sempre o status da IA; sem ficha, é o Nix. */
export function createRobot(look) {
  const [W, H, D] = look?.corpo ?? [0.58, 0.54, 0.52];
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const ice = new THREE.MeshStandardMaterial({ color: look?.cor ?? C.gelo, roughness: 0.3, emissive: look?.brilho ?? '#7fb9d6', emissiveIntensity: 0.16 });
  const glow = new THREE.MeshBasicMaterial({ color: STATUS.livre, toneMapped: false });
  add(body, box(W, H, D, 0.13), ice, 0, 0, 0);
  add(body, box(0.46, 0.34, 0.05, 0.02), mat('#15201f', 0.3), 0, 0.02, D / 2 - 0.01);
  const face = canvasTexture(256, 180, () => {});
  const fm = add(body, new THREE.PlaneGeometry(0.42, 0.295), new THREE.MeshBasicMaterial({ map: face, toneMapped: false }), 0, 0.02, D / 2 + 0.017); fm.castShadow = false;
  // lasca de gelo no topo e ponto de luz atrás, para ler o status também de costas
  const topo = new THREE.Group(); topo.position.y = H / 2 - 0.01; body.add(topo);
  const roda = TOPOS[look?.topo ?? 'lasca'](topo, ice, mat(look?.brilho ?? C.gelo, 0.4));
  add(body, box(0.26, 0.06, 0.03, 0.015), glow, 0, 0.06, -D / 2 - 0.002).castShadow = false;
  const ring = add(root, new THREE.TorusGeometry(0.24, 0.022, 10, 48), glow, 0, -0.42, 0, Math.PI / 2); ring.castShadow = false;
  let light;
  if (!look) { light = new THREE.PointLight(STATUS.livre, 1.4, 2.6, 1.8); light.position.y = -0.45; root.add(light); } else { // o time usa um brilho pintado no piso, bem mais leve que outra luz
    brilhoNoPiso ??= canvasTexture(128, 128, (g) => { const k = g.createRadialGradient(64, 64, 4, 64, 64, 64); k.addColorStop(0, '#ffffff'); k.addColorStop(1, '#ffffff00'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); });
    light = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: brilhoNoPiso, transparent: true, opacity: 0.38, depthWrite: false, toneMapped: false })); light.rotation.x = -Math.PI / 2; light.position.y = -1.1; root.add(light); light.color = light.material.color;
  }
  const hands = [-1, 1].map((s) => { const h = add(root, ball(0.075, 18), ice, s * 0.4, -0.12, 0.12); h.scale.set(0.8, 1, 1); return h; });

  const col = new THREE.Color(STATUS.livre); let drawn = '';
  function drawFace(status, blink, scan) {
    const k = `${status}${blink}${scan}`; if (k === drawn) return; drawn = k;
    const { ctx: g, canvas } = face.userData; g.fillStyle = '#15201f'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.strokeStyle = g.fillStyle = STATUS[status]; g.lineWidth = 15; g.lineCap = 'round';
    for (const s of [-1, 1]) {
      const x = 128 + s * 52 + scan * 7, y = 78;
      g.beginPath();
      if (blink) { g.moveTo(x - 17, y); g.lineTo(x + 17, y); g.stroke(); }
      else if (status === 'livre') { g.arc(x, y + 12, 21, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      else if (status === 'trabalhando') { g.roundRect(x - 19, y - 10, 38, 24, 9); g.fill(); }
      else { g.arc(x, y, 21, 0, 7); g.fill(); }
    }
    g.lineWidth = 9; g.beginPath();
    if (status === 'trabalhando') { g.moveTo(112, 134); g.lineTo(144, 134); } else if (status === 'aguardando') g.arc(128, 134, 9, 0, 7); else g.arc(128, 116, 26, 0.5, Math.PI - 0.5);
    g.stroke(); face.needsUpdate = true;
  }

  const carry = v(0, 0, 0);
  const api = {
    root, status: 'livre', yaw: 0.6, carrying: false, reach: 0, spin: 0, speed: 0,
    /** ponto à frente do corpo onde a peça é segurada */
    carryPoint() { return root.localToWorld(carry.set(0, -0.14, 0.42)); },
    update(t, dt) {
      col.lerp(tmpCol.set(STATUS[api.status]), 1 - Math.exp(-6 * dt)); glow.color.copy(col); light.color.copy(col);
      const bob = Math.sin(t * 2) * 0.03; body.position.y = bob; root.rotation.y = api.yaw + api.spin;
      body.rotation.x = damp(body.rotation.x, api.speed * 0.22, 5, dt); body.rotation.z = Math.sin(t * 1.3) * 0.025;
      if (roda) roda.rotation.y = t * (api.status === 'trabalhando' ? 1.6 : 0.3);
      ring.scale.setScalar(1 + Math.sin(t * 2) * 0.05);
      drawFace(api.status, t % 3.3 < 0.13, api.status === 'trabalhando' ? Math.round(Math.sin(t * 3) * 2) : 0);
      hands.forEach((h, i) => { const s = i ? 1 : -1, work = api.reach * Math.sin(t * 7 + i * 2) * 0.05;
        const tx = api.carrying ? s * 0.27 : s * (0.4 - api.reach * 0.14), ty = api.carrying ? -0.14 : -0.12 + api.reach * 0.14 + work, tz = api.carrying ? 0.42 : 0.12 + api.reach * 0.36;
        h.position.set(damp(h.position.x, tx, 8, dt), damp(h.position.y, ty + bob * 0.6, 8, dt), damp(h.position.z, tz, 8, dt)); });
    },
  };
  const tmpCol = new THREE.Color();
  return api;
}
