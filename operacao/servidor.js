import { criarMotor, ErroDeUso } from './motor.js';
import { criarRespostas } from './respostas.js';
import { abrirBanco } from './banco.js';

// Liga o motor ao servidor de desenvolvimento, em /__operacao/. Só atende este computador.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

export function criarOperacao(arquivo) {
  // o servidor reinicia sozinho quando a configuração muda: o motor anterior para antes de o novo abrir o banco
  globalThis.__officeOperacao?.parar(); const motor = globalThis.__officeOperacao = criarMotor({ banco: abrirBanco(arquivo), respostas: criarRespostas() });
  const ler = (req) => new Promise((ok, erro) => { let c = ''; req.setEncoding('utf8'); req.on('data', (d) => { c += d; if (c.length > 20000) { erro(new ErroDeUso('Texto grande demais.')); req.destroy(); } }); req.on('end', () => { try { const v = JSON.parse(c || '{}'); if (!v || typeof v !== 'object' || Array.isArray(v)) throw 0; ok(v); } catch { erro(new ErroDeUso('Pedido inválido.')); } }); req.on('error', erro); });
  const rotas = [
    ['GET', /^estado$/, (_, p) => motor.estado(p.has('desde') ? Number(p.get('desde')) : undefined)],
    ['GET', /^catalogo$/, () => motor.catalogo()], ['GET', /^dias$/, () => motor.dias()], ['GET', /^historico$/, (_, p) => motor.historico(Number(p.get('antes')))], ['GET', /^tarefas\/(\d+)$/, ([id]) => motor.tarefa(id)],
    ['POST', /^tarefas$/, (_, __, v) => motor.criarTarefa(v)], ['POST', /^tarefas\/(\d+)\/decisao$/, ([id], _, v) => motor.decidir(id, v)], ['POST', /^tarefas\/(\d+)\/destravar$/, ([id], _, v) => motor.destravar(id, v)], ['POST', /^tarefas\/(\d+)\/encerrar$/, ([id]) => motor.encerrar(id)],
    ['POST', /^dia$/, () => motor.rodarDia()], ['POST', /^horario$/, (_, __, v) => motor.horarioReal(v.ligado === true)], ['POST', /^recomecar$/, (_, __, v) => motor.recomecar(v.confirma)],
  ];
  return {
    parar() { motor.parar(); if (globalThis.__officeOperacao === motor) delete globalThis.__officeOperacao; },
    async atender(req, res) {
      const fim = (codigo, v) => { if (res.destroyed) return; res.statusCode = codigo; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(v)); };
      const { host = '', origin } = req.headers, url = new URL(req.url, 'http://localhost'), caminho = url.pathname.replace(/^\/+/, '');
      let mesmaOrigem = !origin; try { mesmaOrigem ||= new URL(origin).host === host; } catch { /* origem inválida */ }
      if (!LOCAL.test(host) || !mesmaOrigem || (req.method === 'POST' && (!origin || !req.headers['content-type']?.startsWith('application/json')))) return fim(403, { erro: 'Pedido recusado.' });
      try {
        for (const [metodo, forma, fazer] of rotas) { const m = req.method === metodo && caminho.match(forma); if (m) return fim(200, fazer(m.slice(1), url.searchParams, metodo === 'POST' ? await ler(req) : null)); }
        fim(404, { erro: 'Endereço desconhecido.' });
      } catch (e) { if (e instanceof ErroDeUso) return fim(400, { erro: e.message }); console.error('off.ice, operação:', e); fim(500, { erro: 'Algo deu errado ao gravar. Tente de novo.' }); }
    },
  };
}
