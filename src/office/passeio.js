// Andar pelo escritório: rota em linhas retas, levantar antes de sair, sentar ao chegar.
/** ponto em coordenadas da mesa (x = esquerda da pessoa, z = frente) convertido para o andar */
export const naMesa = (posto, x, z) => ({ x: posto.x + Math.cos(posto.giro) * x + Math.sin(posto.giro) * z, z: posto.z - Math.sin(posto.giro) * x + Math.cos(posto.giro) * z });

/** Quem anda guarda: p (pessoa), rota (pontos que faltam) e giro (para onde olha parado). */
export const andarilho = (p) => ({ p, rota: [], giro: null });

// todos que podem estar em pé no escritório: quem anda desvia deles
let transito = [];
export const setTransito = (pessoas) => { transito = pessoas; };
/** empurra para longe de quem está perto e, de frente com alguém, puxa para a direita */
function desvio(p, dx, dz, saida) {
  saida.x = 0; saida.z = 0; const P = p.root.position;
  for (const q of transito) {
    if (q === p || (q.sentado && q.postura > 0.9)) continue; const Q = q.root.position, ox = P.x - Q.x, oz = P.z - Q.z, d = Math.hypot(ox, oz); if (d > 1.05 || d < 1e-4) continue;
    const k = (1.05 - d) / 1.05, frente = -(ox * dx + oz * dz) / d; saida.x += (ox / d) * k * 1.4; saida.z += (oz / d) * k * 1.4;
    if (frente > 0.2) { saida.x += -dz * k * 1.1; saida.z += dx * k * 1.1; } // mão direita
  }
  return saida;
}
const fuga = { x: 0, z: 0 }; // reaproveitado a cada passo

export function caminhar(a, dt, naPropriaMesa) {
  const { p } = a, P = p.root.position, alvo = a.rota[0]; let giro = a.giro ?? (naPropriaMesa ? p.look.posto.giro : p.root.rotation.y); p.velocidade = 0;
  if (alvo) {
    p.sentado = false; if (p.postura > 0.3) return; // primeiro levanta
    const dx = alvo.x - P.x, dz = alvo.z - P.z, d = Math.hypot(dx, dz), v = alvo.fim ? 0.8 : 1.35;
    if (d < 0.06 || d < v * dt) { P.x = alvo.x; P.z = alvo.z; a.rota.shift(); if (alvo.fim) p.sentado = true; giro = alvo.fim ? alvo.giro ?? p.look.posto.giro : giro; }
    else {
      // perto do destino final não desvia: precisa encaixar na cadeira ou no lugar marcado
      const ux = dx / d, uz = dz / d, f = alvo.fim && d < 0.8 ? Object.assign(fuga, { x: 0, z: 0 }) : desvio(p, ux, uz, fuga), mx = ux + (alvo.fim && d < 0.8 ? 0 : f.x), mz = uz + (alvo.fim && d < 0.8 ? 0 : f.z), m = Math.hypot(mx, mz) || 1;
      P.x += (mx / m) * v * dt; P.z += (mz / m) * v * dt; p.velocidade = v; giro = alvo.fim && d < 0.8 ? alvo.giro ?? p.look.posto.giro : Math.atan2(mx, mz);
    }
  }
  const dif = giro - p.root.rotation.y; p.root.rotation.y += Math.atan2(Math.sin(dif), Math.cos(dif)) * (1 - Math.exp(-9 * dt));
}

// vão de cada setor para o corredor (z = 4.2) e o ponto logo depois da porta
const PORTAS = {
  's-comercial': [[0.9, 5.2]], 's-estrategia': [[7.1, 5.2]], 's-criacao': [[0.6, 3.25]], 's-trafego': [[12.55, 5.2], [12.65, 8.2]], 's-operacoes': [[15.7, 5.2]], 's-po': [[14.95, 3.25]],
};
/** caminho entre dois setores passando pelo corredor */
export function trajeto(de, para, fim) {
  if (de === para) return [fim]; const sai = [...PORTAS[de]].reverse(), entra = PORTAS[para], r = (p) => ({ x: p[0], z: p[1] });
  return [...sai.map(r), { x: sai.at(-1)[0], z: 4.2 }, { x: entra[0][0], z: 4.2 }, ...entra.map(r), fim];
}
