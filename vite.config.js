import { createHash } from 'node:crypto';
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const aqui = (n) => resolve(import.meta.dirname, n), FONTES = ['team', 'fichas', 'aparencia', 'person', 'head', 'hair', 'sculpt', 'tape'].map((n) => aqui(`src/office/${n}.js`)), FICHAS = aqui('src/office/fichas.js');

const MARCA = aqui('public/pessoas/versao.txt'), hash = () => createHash('sha1').update(FONTES.map((f) => readFileSync(f)).join()).digest('hex').slice(0, 10);
const emDia = (versao) => existsSync(MARCA) && readFileSync(MARCA, 'utf8') === versao, comando = (versao) => [process.execPath, [aqui('scripts/esculpir.mjs'), versao]];

/** Recalcula os modelos da equipe quando o código ou as fichas mudam e recebe o que o montador salva. */
function pessoas() {
  let fila = Promise.resolve();
  return {
    name: 'pessoas',
    config() { const versao = hash(); if (!emDia(versao)) execFileSync(...comando(versao), { stdio: 'inherit' }); return { define: { __PESSOAS__: JSON.stringify(versao) } }; },
    /** recalcula sem travar o servidor e só então recarrega a página: antes disso, modelos e fichas não combinam */
    async handleHotUpdate({ file, server }) {
      if (!FONTES.includes(resolve(file))) return;
      fila = fila.then(async () => { const versao = hash(); if (!emDia(versao)) await promisify(execFile)(...comando(versao)); }).catch((e) => server.config.logger.error(`esculpir: ${e.message}`));
      await fila; server.ws.send({ type: 'full-reload' }); return [];
    },
    configureServer(server) {
      // só existe no servidor de desenvolvimento: grava uma ficha em src/office/fichas.js
      server.middlewares.use('/__fichas', (req, res) => {
        const fim = (code, msg) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(msg)); };
        const origem = req.headers.origin; if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json') || !origem || new URL(origem).host !== req.headers.host) return fim(403, { erro: 'pedido recusado' });
        let corpo = ''; req.on('data', (d) => { corpo += d; if (corpo.length > 20000) req.destroy(); });
        req.on('end', async () => {
          try {
            const { id, ficha } = JSON.parse(corpo); if (!/^[a-z0-9-]{1,32}$/.test(id) || (ficha !== null && (typeof ficha !== 'object' || Array.isArray(ficha)))) return fim(400, { erro: 'ficha inválida' });
            const { default: atuais } = await import(`${pathToFileURL(FICHAS).href}?t=${Date.now()}`), novas = { ...atuais }; if (ficha) novas[id] = ficha; else delete novas[id];
            fim(200, { ok: true }); writeFileSync(FICHAS, `// Gravado pelo montador de personagem. Cada ficha salva aqui vale mais que a de team.js.\nexport default ${JSON.stringify(novas, null, 2)};\n`);
          } catch { fim(400, { erro: 'ficha inválida' }); }
        });
      });
    },
  };
}

/** O modo de operação: motor e banco de dados locais. Só existe no servidor de desenvolvimento; a vitrine publicada não depende dele. */
function operacao() {
  let op = null;
  return {
    name: 'operacao', apply: 'serve',
    config: () => ({ server: { watch: { ignored: ['**/dados/**'] } } }),
    async configureServer(server) {
      server.middlewares.use('/dados', (req, res) => { res.statusCode = 403; res.end(); }); // o arquivo do banco não é uma página
      server.middlewares.use('/operacao', (req, res, next) => { if (!['/', ''].includes(req.url.split('?')[0])) return next(); res.statusCode = 302; res.setHeader('location', '/?operacao'); res.end(); });
      try { const { criarOperacao } = await import(pathToFileURL(aqui('operacao/servidor.js')).href); op = criarOperacao(process.env.OFFICE_DADOS || aqui('dados/operacao.db')); }
      catch (e) { server.config.logger.error(`operação: ${e.message}`); } // sem banco, a vitrine continua funcionando
      server.middlewares.use('/__operacao', (req, res) => { if (op) return op.atender(req, res); res.statusCode = 503; res.end('{"erro":"O banco de dados não abriu. Veja o terminal."}'); });
    },
    closeBundle() { op?.parar(); op = null; },
  };
}

export default { plugins: [pessoas(), operacao()] };
