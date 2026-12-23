import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { CADEIRAS } from './regras.js';
import { PRIMEIRAS, MODELOS } from './textos.js';

// O banco de dados do ensaio: um arquivo só, com o SQLite que já vem no Node.
const TABELAS = `
CREATE TABLE IF NOT EXISTS meta (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cadeiras (id TEXT PRIMARY KEY, nome TEXT NOT NULL, cargo TEXT NOT NULL, assistente TEXT NOT NULL, assistente_nome TEXT NOT NULL, assistente_faz TEXT NOT NULL,
  revisor TEXT NOT NULL REFERENCES cadeiras(id) DEFERRABLE INITIALLY DEFERRED, ocupante TEXT NOT NULL DEFAULT 'prontas', ativa INTEGER NOT NULL DEFAULT 1, CHECK (revisor <> id));
CREATE TABLE IF NOT EXISTS tarefas (id INTEGER PRIMARY KEY AUTOINCREMENT, titulo TEXT NOT NULL, detalhe TEXT NOT NULL DEFAULT '', pronto TEXT NOT NULL DEFAULT '', modelo TEXT,
  responsavel TEXT NOT NULL REFERENCES cadeiras(id), revisor TEXT NOT NULL REFERENCES cadeiras(id), acao TEXT NOT NULL, origem TEXT NOT NULL, prazo TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'a_fazer', passo TEXT NOT NULL DEFAULT 'assistente', descrita INTEGER NOT NULL DEFAULT 0, chamada INTEGER NOT NULL DEFAULT 0, ordem INTEGER NOT NULL DEFAULT 0,
  voltas_colega INTEGER NOT NULL DEFAULT 0, voltas_diretor INTEGER NOT NULL DEFAULT 0, falhas INTEGER NOT NULL DEFAULT 0, motivo TEXT NOT NULL DEFAULT '', orientacao TEXT NOT NULL DEFAULT '', apoio TEXT NOT NULL DEFAULT '',
  criada_em TEXT NOT NULL, mudou_em TEXT NOT NULL, fila_em TEXT, concluida_em TEXT, concluida_dia TEXT, CHECK (responsavel <> revisor));
CREATE TABLE IF NOT EXISTS entregas (id INTEGER PRIMARY KEY AUTOINCREMENT, tarefa INTEGER NOT NULL REFERENCES tarefas(id), versao INTEGER NOT NULL, resumo TEXT NOT NULL, corpo TEXT NOT NULL, peca TEXT, mudou TEXT NOT NULL DEFAULT '', apoio TEXT NOT NULL DEFAULT '', em TEXT NOT NULL, UNIQUE (tarefa, versao));
CREATE TABLE IF NOT EXISTS aprovacoes (id INTEGER PRIMARY KEY AUTOINCREMENT, tarefa INTEGER NOT NULL REFERENCES tarefas(id), entrega INTEGER NOT NULL REFERENCES entregas(id), quem TEXT NOT NULL, resposta TEXT NOT NULL CHECK (resposta IN ('aprovar', 'ajuste', 'recusar')), comentario TEXT NOT NULL DEFAULT '', em TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS eventos (id INTEGER PRIMARY KEY AUTOINCREMENT, em TEXT NOT NULL, dia TEXT NOT NULL, tipo TEXT NOT NULL, tarefa INTEGER REFERENCES tarefas(id), quem TEXT, para TEXT, texto TEXT NOT NULL, custo REAL NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS dias (dia TEXT PRIMARY KEY, fase TEXT NOT NULL, modo TEXT NOT NULL, plano TEXT NOT NULL DEFAULT '', resumo TEXT NOT NULL DEFAULT '', iniciado_em TEXT NOT NULL, encerrado_em TEXT);
CREATE INDEX IF NOT EXISTS eventos_tarefa ON eventos (tarefa, id);
CREATE INDEX IF NOT EXISTS tarefas_estado ON tarefas (estado, ordem);`;

export function abrirBanco(arquivo) {
  if (arquivo !== ':memory:') mkdirSync(dirname(arquivo), { recursive: true });
  const db = new DatabaseSync(arquivo), prontos = new Map();
  // sem WAL: um arquivo só, mais seguro em pasta sincronizada
  db.exec('PRAGMA journal_mode = DELETE; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;'); db.exec(TABELAS);
  const q = (sql) => { let s = prontos.get(sql); if (!s) prontos.set(sql, s = db.prepare(sql)); return s; };
  let dentro = false;
  const b = {
    um: (sql, ...v) => q(sql).get(...v) ?? null,
    todos: (sql, ...v) => q(sql).all(...v),
    rodar: (sql, ...v) => q(sql).run(...v),
    /** tudo ou nada: se algo falha no meio, nenhuma mudança fica */
    transacao(fn) { if (dentro) return fn(); dentro = true; db.exec('BEGIN IMMEDIATE'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } finally { dentro = false; } },
    meta: (chave, valor) => { if (valor === undefined) return b.um('SELECT valor FROM meta WHERE chave = ?', chave)?.valor ?? null; b.rodar('INSERT INTO meta VALUES (?, ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor', chave, String(valor)); return valor; },
    inserir(tabela, campos) { const k = Object.keys(campos); return Number(b.rodar(`INSERT INTO ${tabela} (${k}) VALUES (${k.map(() => '?')})`, ...Object.values(campos)).lastInsertRowid); },
    mudar(id, campos) { const k = Object.keys(campos); b.rodar(`UPDATE tarefas SET ${k.map((x) => `${x} = ?`)} WHERE id = ?`, ...Object.values(campos), id); },
    tarefa: (id) => b.um('SELECT * FROM tarefas WHERE id = ?', id),
    /** apaga tudo, inclusive a numeração */
    apagar() { b.transacao(() => { for (const t of ['aprovacoes', 'entregas', 'eventos', 'tarefas', 'dias', 'cadeiras', 'meta']) db.exec(`DELETE FROM ${t}`); db.exec('DELETE FROM sqlite_sequence'); }); },
    fechar() { if (db.isOpen) db.close(); },
  };
  return b;
}

/** Cadeiras e as primeiras tarefas do lançamento, só quando o banco está vazio. */
export function semear(b, { criar }) {
  if (b.um('SELECT 1 FROM cadeiras')) return false;
  b.transacao(() => { for (const c of CADEIRAS) b.inserir('cadeiras', c); for (const m of PRIMEIRAS) criar({ modelo: m, ...MODELOS[m] }); });
  return true;
}
