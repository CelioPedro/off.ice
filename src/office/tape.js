import * as THREE from 'three';

// Grava as esculturas de uma pessoa num arquivo compacto e as lê de volta no navegador.
const zig = (n) => (n << 1) ^ (n >> 31), zag = (n) => (n >>> 1) ^ -(n & 1), c = new THREE.Color();

export function encode(geos) {
  const out = [], f = new Float32Array(1), fb = new Uint8Array(f.buffer);
  const varint = (n) => { while (n > 127) { out.push((n & 127) | 128); n >>>= 7; } out.push(n); };
  varint(geos.length);
  for (const g of geos) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, K = g.attributes.color?.array, I = g.index.array, n = P.length / 3;
    varint(n); varint(I.length); out.push(K ? 1 : 0);
    for (let a = 0; a < 3; a++) {
      let lo = Infinity, hi = -Infinity; for (let i = a; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); }
      for (const x of [lo, hi - lo || 1]) { f[0] = x; out.push(...fb); }
      let last = 0; for (let i = a; i < P.length; i += 3) { const q = Math.round(((P[i] - lo) / (hi - lo || 1)) * 16383); varint(zig(q - last)); last = q; }
    }
    for (let a = 0; a < 3; a++) for (let i = a; i < N.length; i += 3) out.push(Math.round(N[i] * 127) & 255);
    if (K) { const rgb = []; for (let i = 0; i < K.length; i += 3) { c.setRGB(K[i], K[i + 1], K[i + 2]).convertLinearToSRGB(); rgb.push([c.r, c.g, c.b].map((x) => Math.round(x * 255))); } for (let a = 0; a < 3; a++) for (const p of rgb) out.push(p[a]); }
    let last = 0; for (const i of I) { varint(zig(i - last)); last = i; }
  }
  return Uint8Array.from(out);
}

export function decode(b) {
  let o = 0; const view = new DataView(b.buffer, b.byteOffset), geos = [];
  const varint = () => { let n = 0, s = 0, x; do { x = b[o++]; n |= (x & 127) << s; s += 7; } while (x & 128); return n; };
  const float = () => { const x = view.getFloat32(o, true); o += 4; return x; };
  for (let count = varint(); count > 0; count--) {
    const n = varint(), m = varint(), colored = b[o++], P = new Float32Array(n * 3), N = new Int8Array(n * 4), I = n > 65535 ? new Uint32Array(m) : new Uint16Array(m);
    for (let a = 0; a < 3; a++) { const lo = float(), k = float() / 16383; let last = 0; for (let i = 0; i < n; i++) { last += zag(varint()); P[i * 3 + a] = lo + last * k; } }
    for (let a = 0; a < 3; a++) for (let i = 0; i < n; i++) N[i * 4 + a] = (b[o++] << 24) >> 24;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
    if (colored) { const K = new Float32Array(n * 3); for (let i = 0; i < n; i++) { c.setRGB(b[o + i] / 255, b[o + n + i] / 255, b[o + 2 * n + i] / 255).convertSRGBToLinear(); c.toArray(K, i * 3); } o += n * 3; g.setAttribute('color', new THREE.BufferAttribute(K, 3)); }
    let last = 0; for (let i = 0; i < m; i++) { last += zag(varint()); I[i] = last; }
    g.setIndex(new THREE.BufferAttribute(I, 1)); geos.push(g);
  }
  return geos;
}

/** Busca os modelos prontos. Devolve null se algo falhar: nesse caso a pessoa é esculpida na hora. */
export async function load(url) {
  try {
    const r = await fetch(url); if (!r.ok) return null;
    return decode(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
  } catch { return null; }
}
