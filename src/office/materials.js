import * as THREE from 'three';

// Paleta da sala. Trocar a marca = trocar estes valores.
export const C = {
  fundo: '#1c2b2a', petroleo: '#2f5f59', reboco: '#efe3cf', carvalho: '#c08a55', nogueira: '#7b4b2e',
  mostarda: '#eeb02f', framboesa: '#cf3f63', tinta: '#22302f', creme: '#fbf4e6', folha: '#4f8a4a',
  folhaEscura: '#336b41', barro: '#c4663f', metal: '#b9b4a8', pele: '#b97850', cabelo: '#2b1a17',
  gelo: '#d9f1f7',
};
export const STATUS = { trabalhando: '#8f7bff', aguardando: '#ffb02e', livre: '#4fd88b' };

const cache = new Map();
/** Um material por combinação cor+acabamento, para a cena inteira parecer do mesmo conjunto. */
export function mat(color, roughness = 0.75, metalness = 0) {
  const k = `${color}|${roughness}|${metalness}`;
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  return cache.get(k);
}

export function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData = { canvas, ctx };
  return tex;
}

export function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** concreto claro e polido, com placas grandes */
export function concreteTexture() {
  return canvasTexture(1024, 1024, (g, w, h) => {
    const r = rng(7); g.fillStyle = '#dcd9d3'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, s = 40 + r() * 180, k = g.createRadialGradient(x, y, 0, x, y, s), a = 0.012 + r() * 0.02; k.addColorStop(0, r() < 0.5 ? `rgba(120,114,104,${a})` : `rgba(255,255,255,${a})`); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(x - s, y - s, s * 2, s * 2); }
    g.strokeStyle = 'rgba(110,104,96,0.28)'; g.lineWidth = 2; for (const p of [0, 512]) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
  });
}

export function drawLayout(g, w, h, n) {
  const p = [
    ['#fbf4e6', '#cf3f63', '#22302f'], ['#eeb02f', '#22302f', '#fbf4e6'], ['#2f5f59', '#eeb02f', '#fbf4e6'],
  ][n];
  g.fillStyle = p[0]; g.fillRect(0, 0, w, h);
  const bar = (x, y, bw, bh, c = p[2]) => { g.fillStyle = c; g.fillRect(x * w, y * h, bw * w, bh * h); };
  g.fillStyle = p[1];
  if (n === 0) {
    g.beginPath(); g.arc(w * 0.62, h * 0.36, w * 0.3, 0, 7); g.fill();
    bar(0.1, 0.7, 0.62, 0.06); bar(0.1, 0.79, 0.42, 0.06); bar(0.1, 0.91, 0.25, 0.018);
  } else if (n === 1) {
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w * 0.1, h * 0.94, w * (0.82 - i * 0.2), -Math.PI / 2, 0); g.lineWidth = w * 0.085; g.strokeStyle = i % 2 ? p[2] : p[1]; g.stroke(); }
    bar(0.1, 0.08, 0.7, 0.07); bar(0.1, 0.18, 0.45, 0.07);
  } else {
    g.beginPath(); g.moveTo(w * 0.1, h * 0.6); g.lineTo(w * 0.5, h * 0.1); g.lineTo(w * 0.9, h * 0.6); g.fill();
    g.fillStyle = '#cf3f63'; g.beginPath(); g.arc(w * 0.5, h * 0.6, w * 0.2, Math.PI, 0); g.fill();
    bar(0.1, 0.7, 0.8, 0.07); bar(0.1, 0.81, 0.5, 0.07);
  }
}
