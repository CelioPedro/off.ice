// Copia as fichas de src/office/team.js para fichas.json, que o Blender lê. Rodar: node fichas.mjs
import { writeFileSync } from 'node:fs'; import { EQUIPE } from '../src/office/team.js';
writeFileSync(new URL('fichas.json', import.meta.url), JSON.stringify(Object.fromEntries(EQUIPE.map(({ posto, rotina, ...f }) => [f.id === 'pessoa' ? 'lia' : f.id, f])), null, 1)); console.log(EQUIPE.length, 'fichas');
