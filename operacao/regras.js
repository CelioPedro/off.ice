// As regras da empresa, tiradas do documento "off.ice: como a empresa funciona". Para mudar o jeito de trabalhar, comece aqui.

/** Máximo de pedidos esperando o diretor. Com a fila cheia, a equipe segue só no trabalho interno. */
export const LIMITE_FILA = 5;
/** Quantas tentativas sem sucesso (devoluções seguidas ou falhas) até a tarefa ser marcada como travada. */
export const TENTATIVAS = 2;
/** Aprovações seguidas sem ajuste, no mesmo tipo de ação, para o Rui poder sugerir menos controle. */
export const CONFIANCA = 20;

/** Horários sugeridos no documento. Valem quando "Seguir o horário real" está ligado. */
export const ROTINA = { plano: '08:30', trabalho: '09:00', resumo: '17:30', soDiasUteis: true };

/** Quanto cada passo demora, em milissegundos. Dá tempo de a cena 3D mostrar o que aconteceu. */
export const TEMPOS = { descrever: 5000, assistente: 11000, producao: 12000, revisao: 22000, plano: 6000, resumo: 6000 };

/** As cadeiras. `ocupante` diz quem senta: 'prontas' (respostas prontas), depois 'ia' ou 'pessoa'. As regras são as mesmas. */
export const CADEIRAS = [
  { id: 'bia', nome: 'Bia', cargo: 'Product owner', assistente: 'lume', assistente_nome: 'Lume', assistente_faz: 'pesquisa', revisor: 'rui' },
  { id: 'rui', nome: 'Rui', cargo: 'Gestão de projetos', assistente: 'bip', assistente_nome: 'Bip', assistente_faz: 'triagem', revisor: 'bia' },
  { id: 'lia', nome: 'Lia', cargo: 'Design', assistente: 'nix', assistente_nome: 'Nix', assistente_faz: 'variações', revisor: 'maya' },
  { id: 'maya', nome: 'Maya', cargo: 'Conteúdo e redes', assistente: 'eco', assistente_nome: 'Eco', assistente_faz: 'métricas', revisor: 'bia' },
];

/** Quem decide o quê. sai: a entrega sai da empresa ou muda o rumo dela, então passa pela fila do diretor. */
export const ACOES = {
  interna: { nome: 'Trabalho interno', sai: false },
  objetivo: { nome: 'Mudar o objetivo ou o rumo', sai: true },
  publicar: { nome: 'Publicar no site ou nas redes', sai: true },
  responder: { nome: 'Responder a um interessado ou cliente', sai: true },
  preco: { nome: 'Definir preço, prazo ou contrato', sai: true },
  gasto: { nome: 'Contratar ferramenta ou gastar', sai: true },
  dados: { nome: 'Apagar ou acessar dados de cliente', sai: true },
};

export const ESTADOS = {
  a_fazer: 'A fazer', fazendo: 'Fazendo', revisao: 'Em revisão', espera_vaga: 'Esperando vaga na fila', aguardando: 'Aguardando você',
  concluida: 'Concluída', travada: 'Travada', recusada: 'Recusada',
};

// ---------- calendário (datas como 'AAAA-MM-DD', sem fuso) ----------
const p2 = (n) => String(n).padStart(2, '0');
export const dataDe = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const horaDe = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
const meioDia = (s) => new Date(`${s}T12:00:00`);
export const semanaDe = (s) => meioDia(s).getDay(); // 0 é domingo
export const diaUtil = (s) => !ROTINA.soDiasUteis || (semanaDe(s) > 0 && semanaDe(s) < 6);
export function somarDias(s, n) { const d = meioDia(s); d.setDate(d.getDate() + n); return dataDe(d); }
export function proximoUtil(s) { let d = s; while (!diaUtil(d)) d = somarDias(d, 1); return d; }
export function somarUteis(s, n) { let d = s; while (n > 0) { d = somarDias(d, 1); if (diaUtil(d)) n--; } return proximoUtil(d); }
