// Recolhe da cena aberta (npm run dev) os móveis parados, para o Blender calcular a sombra deles no chão.
// No console do navegador: (await import('/modelagem/moveis/planta.js')).salvar()
export function colher() {
  const S = window.__sala, sala = S.sala3d, P = [], v = sala.position.clone(); sala.updateMatrixWorld(true);
  sala.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || o.material.transparent || !o.receiveShadow && !o.castShadow) return; const g = o.geometry, p = g.attributes.position, n = g.index ? g.index.count : p.count;
    for (let i = 0; i < n; i += 3) { const T = [0, 1, 2].map((k) => { v.fromBufferAttribute(p, g.index ? g.index.getX(i + k) : i + k).applyMatrix4(o.matrixWorld); return [v.x, v.y, v.z]; }); if (T.every((t) => t[1] < 0.03) || T.some((t) => t[1] < -0.05) || T.every((t) => t[1] > 2.6)) continue; P.push(...T.flat()); }
  });
  return new Float32Array(P);
}
export function salvar() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([colher()])); a.download = 'planta.bin'; a.click(); }
