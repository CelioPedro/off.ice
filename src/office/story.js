import * as THREE from 'three';
import gsap from 'gsap';
import { canvasTexture, drawLayout, mat, C } from './materials.js';
import { add, box, BOARD, DESK_Y } from './room.js';
import { PESSOA, IA } from './content.js';

const NA_MESA = { x: -1.1, y: DESK_Y + 0.02, z: -0.02 };
const LIVRE = { x: 1.6, z: -1.35, yaw: 0.8 };

/** O ciclo da sala: a IA monta três variações, a pessoa escolhe e aprova, a tela recebe a peça. */
export function createStory({ scene, person, robot, onStatus, onApprove }) {
  const cards = [0, 1, 2].map((n) => {
    const g = new THREE.Group(); scene.add(g);
    add(g, box(0.56, 0.74, 0.012, 0.004), mat(C.creme, 0.9));
    const map = canvasTexture(300, 404, (c, w, h) => drawLayout(c, w, h, n));
    add(g, new THREE.PlaneGeometry(0.52, 0.7), new THREE.MeshStandardMaterial({ map, roughness: 0.85 }), 0, 0, 0.0075).castShadow = false;
    g.visible = false; g.userData.held = false;
    return g;
  });

  // selo de aprovado
  const seal = new THREE.Group(); scene.add(seal); seal.visible = false;
  add(seal, new THREE.CylinderGeometry(0.085, 0.085, 0.02, 32), mat('#2fa866', 0.5));
  const tick = new THREE.CatmullRomCurve3([[-0.04, 0], [-0.012, 0.03], [0.045, -0.035]].map(([x, z]) => new THREE.Vector3(x, 0.014, z)), false, 'catmullrom', 0);
  add(seal, new THREE.TubeGeometry(tick, 20, 0.01, 8), mat(C.creme));
  seal.position.set(NA_MESA.x + 0.06, NA_MESA.y + 0.02, NA_MESA.z + 0.1); seal.rotation.y = Math.PI;

  const R = robot.root.position; R.set(LIVRE.x, 1.12, LIVRE.z); robot.yaw = LIVRE.yaw;
  const say = (status, text) => { robot.status = status; onStatus(status, text); };
  const last = R.clone();
  let round = 0, tl = null;

  const go = (t, x, z, yaw, at, dur) => t
    .to(R, { x, z, duration: dur, ease: 'power2.inOut' }, at)
    .to(robot, { yaw, duration: dur * 0.8, ease: 'power2.inOut' }, at);

  function play() {
    const pick = [1, 0, 2][round++ % 3], card = cards[pick];
    cards.forEach((c) => { c.visible = false; c.userData.held = false; });
    seal.visible = false; person.mode = 'desenhar'; robot.spin = 0;
    tl = gsap.timeline({ onComplete: play });

    // 1. a IA monta e prende três variações
    cards.forEach((c, n) => {
      const at = n * 2.9, x = BOARD.slots[n];
      tl.call(() => { say('trabalhando', `${IA} monta a variação ${n + 1} de 3`); robot.reach = 1; robot.carrying = false; }, null, at + 0.01);
      go(tl, x - 0.45, -2.62, 2.55, at, n ? 0.9 : 1.6);
      tl.call(() => { c.visible = true; c.userData.held = true; }, null, at + 1.1)
        .fromTo(c.scale, { x: 0.01, y: 0.01, z: 0.01 }, { x: 0.8, y: 0.8, z: 0.8, duration: 0.5, ease: 'power3.out', immediateRender: false }, at + 1.1)
        .call(() => { c.userData.held = false; }, null, at + 2)
        .to(c.position, { x, y: BOARD.y, z: BOARD.z + 0.03, duration: 0.5, ease: 'power3.inOut' }, at + 2.01)
        .to(c.scale, { x: 1, y: 1, z: 1, duration: 0.5 }, at + 2.01)
        .to(c.rotation, { x: 0, y: 0, z: 0, duration: 0.4 }, at + 2.01);
    });

    // 2. leva uma delas até a mesa
    const a = 8.9;
    tl.call(() => { say('aguardando', `${IA} leva uma variação para ${PESSOA} aprovar`); robot.reach = 0; }, null, a);
    go(tl, BOARD.slots[pick] - 0.1, -2.7, 2.9, a, 0.7);
    tl.call(() => { robot.carrying = true; }, null, a + 0.4)
      .to(card.scale, { x: 0.72, y: 0.72, z: 0.72, duration: 0.5 }, a + 0.7)
      .call(() => { card.userData.held = true; }, null, a + 0.8);
    go(tl, -0.48, -0.95, -0.5, a + 1, 2.1);
    tl.call(() => { person.mode = 'ouvir'; }, null, a + 2.1);

    // 3. a pessoa avalia e aprova
    const b = a + 3.3;
    tl.call(() => { card.userData.held = false; robot.carrying = false; }, null, b)
      .to(card.position, { ...NA_MESA, duration: 0.7, ease: 'power2.inOut' }, b + 0.01)
      .to(card.rotation, { x: -Math.PI / 2, y: 0, z: Math.PI, duration: 0.7, ease: 'power2.inOut' }, b + 0.01)
      .to(card.scale, { x: 0.62, y: 0.62, z: 0.62, duration: 0.7 }, b + 0.01)
      .call(() => { person.mode = 'avaliar'; say('aguardando', `${PESSOA} avalia a variação ${pick + 1}`); }, null, b + 0.5)
      .call(() => { person.mode = 'aprovar'; }, null, b + 3.2)
      .call(() => { seal.visible = true; say('livre', `${PESSOA} aprovou a variação ${pick + 1}`); onApprove(pick); }, null, b + 3.8)
      .fromTo(seal.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 1, y: 1, z: 1, duration: 0.35, ease: 'power3.out' }, b + 3.8)
      .fromTo(robot, { spin: 0 }, { spin: Math.PI * 2, duration: 1, ease: 'power2.inOut' }, b + 4)
      .call(() => { person.mode = 'desenhar'; }, null, b + 5.2);
    go(tl, LIVRE.x, LIVRE.z, LIVRE.yaw, b + 5.4, 1.8);
    tl.call(() => say('livre', `${IA} está livre para o próximo pedido`), null, b + 7)
      .set(seal, { visible: false }, b + 10.4)
      .to(cards.map((c) => c.scale), { x: 0.01, y: 0.01, z: 0.01, duration: 0.4, stagger: 0.12, ease: 'power2.in' }, b + 10.4);
  }

  return {
    start: play,
    /** quadro parado, para quem prefere menos movimento */
    still() {
      cards.forEach((c, n) => { c.position.set(BOARD.slots[n], BOARD.y, BOARD.z + 0.03); c.visible = true; });
      say('livre', 'Sala em pausa');
    },
    esconder() { cards.forEach((c) => { c.visible = false; }); seal.visible = false; }, // no modo de operação a história não acontece
    get timeline() { return tl; },
    pause(p) { tl?.paused(p); },
    update(dt) {
      robot.speed = dt ? Math.min(1, last.distanceTo(R) / dt / 2) : 0; last.copy(R);
      for (const c of cards) if (c.userData.held) { c.position.copy(robot.carryPoint()); c.rotation.set(0, robot.yaw, 0); }
    },
  };
}

/** Telas da mesa: o monitor mostra a peça aprovada; a mesa digitalizadora, o traço em andamento. */
export function createScreens(monitor, tablet) {
  let art = 0, frame = -1;
  const m = canvasTexture(640, 390, () => {}), t = canvasTexture(480, 290, () => {});
  monitor.material.map = m; tablet.material.map = t;
  const drawMonitor = () => {
    const { ctx: g } = m.userData;
    g.fillStyle = '#26302f'; g.fillRect(0, 0, 640, 390);
    g.fillStyle = '#334140'; g.fillRect(0, 0, 70, 390); g.fillRect(500, 0, 140, 390);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i === 2 ? C.mostarda : '#5d6f6c'; g.fillRect(22, 26 + i * 48, 26, 26);
      g.fillStyle = '#5d6f6c'; g.fillRect(520, 34 + i * 40, 60 + (i * 37) % 40, 10);
    }
    g.save(); g.translate(162, 25); drawLayout(g, 252, 340, art); g.restore(); m.needsUpdate = true;
  };
  drawMonitor();
  return {
    approve(n) { art = n; drawMonitor(); },
    update(time) {
      const f = Math.floor(time * 12); if (f === frame) return; frame = f;
      const { ctx: g } = t.userData, p = (time % 9) / 7, N = 90;
      g.fillStyle = C.creme; g.fillRect(0, 0, 480, 290); g.lineCap = 'round';
      [[C.framboesa, 16, 0], [C.petroleo, 9, 1.4]].forEach(([c, lw, ph], k) => {
        g.strokeStyle = c; g.lineWidth = lw; g.beginPath();
        const end = Math.min(1, Math.max(0, p * 2 - k)) * N;
        for (let i = 0; i <= end; i++) { const a = (i / N) * Math.PI * 4; g.lineTo(240 + Math.cos(a + ph) * (40 + i * 1.5), 145 + Math.sin(a * 1.5 + ph) * (30 + i * 0.75)); }
        g.stroke();
      });
      t.needsUpdate = true;
    },
  };
}
