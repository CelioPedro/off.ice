// Esculpe a equipe e grava em public/pessoas. Chamado pelo vite.config.js quando as fichas ou a escultura mudam.
import { gzipSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

// as texturas usam canvas, que não existe no Node; aqui só interessa a geometria
const nada = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => nada }) };

const { EQUIPE } = await import('../src/office/team.js');
const { createPerson } = await import('../src/office/person.js');
const { recordTape, stopTape } = await import('../src/office/sculpt.js');
const { encode } = await import('../src/office/tape.js');

const dir = new URL('../public/pessoas/', import.meta.url); mkdirSync(dir, { recursive: true });
for (const look of EQUIPE) {
  recordTape(); createPerson(look); const pecas = stopTape(), grava = (nome, geos) => { const bin = gzipSync(encode(geos), { level: 9 }); writeFileSync(new URL(nome, dir), bin); return `${(bin.length / 1024).toFixed(0)} KB`; };
  // a leve abre a cena; a completa é baixada depois
  console.log(`${look.id}: leve ${grava(`${look.id}.bin`, pecas.map((p) => p.leve ?? p.cheia))}, completa ${grava(`${look.id}-completo.bin`, pecas.filter((p) => p.leve).map((p) => p.cheia))}`);
}
writeFileSync(new URL('versao.txt', dir), process.argv[2] ?? '');
