import { modeloDe } from './textos.js';
import { ESTADOS, CONFIANCA, ACOES } from './regras.js';

/* A camada de respostas: o único lugar que sabe DE ONDE vem o trabalho de um funcionário.
 *
 * Uma fonte é um objeto com estes métodos, todos assíncronos. Cada um recebe um contexto só de leitura e devolve um objeto.
 * `custo` (em reais) é opcional e entra na conta do dia.
 *
 *   descrever({ tarefa, cadeira })                    -> { pronto, custo? }            quem descreve completa o "pronto quando"
 *   assistir({ tarefa, cadeira })                     -> { texto, custo? }             o assistente adianta o material
 *   produzir({ tarefa, cadeira, versao, ajustes })    -> { resumo, corpo, peca?, mudou?, custo? }  ou  { pergunta, custo? }
 *   revisar({ tarefa, cadeira, entrega, ajustes })    -> { aprovado, comentario, custo? }          cadeira é a de quem revisa
 *   planejar({ dia, tarefas, cadeiras, travadas, atrasadas })              -> { texto, custo? }
 *   resumir({ dia, feitas, esperando, travadas, gasto, confianca, semana }) -> { texto, custo? }
 *
 * `ajustes` é a lista de devoluções, da mais antiga para a mais nova: { quem, comentario }. `peca` é um SVG.
 * Se um método falhar (lançar erro), o motor tenta de novo e, na segunda falha, marca a tarefa como travada.
 *
 * Para ligar IA de verdade em um funcionário: escreva a fonte em um arquivo novo, registre em FONTES (por exemplo `ia: criarFonteIA()`)
 * e troque o `ocupante` da cadeira dele para 'ia' no banco. Os outros continuam com respostas prontas.
 */
const lista = (itens) => itens.map((x) => `- ${x}`).join('\n');
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

const prontas = {
  async descrever({ tarefa }) { return { pronto: tarefa.pronto || 'Outro funcionário revisou e a entrega responde ao pedido.' }; },
  async assistir({ tarefa }) { return { texto: modeloDe(tarefa).apoio }; },
  async produzir({ tarefa, versao, ajustes }) {
    const m = modeloDe(tarefa); if (m.pergunta && !tarefa.orientacao) return { pergunta: m.pergunta };
    const v = m.versoes[Math.min(versao, m.versoes.length) - 1], repetida = versao > m.versoes.length, ultimo = ajustes.at(-1)?.comentario ?? '';
    const corpo = v.corpo.replaceAll('{orientacao}', tarefa.orientacao).replaceAll('{comentario}', ultimo || tarefa.orientacao);
    return { resumo: v.resumo, peca: v.peca, corpo, mudou: versao === 1 ? '' : repetida ? 'Este ensaio não tem outra versão pronta: o texto é o mesmo da versão anterior.' : v.mudou ?? '' };
  },
  async revisar({ tarefa, entrega }) { const m = modeloDe(tarefa), falta = m.colega[entrega.versao - 1]; return falta ? { aprovado: false, comentario: falta } : { aprovado: true, comentario: m.parecer }; },
  async planejar({ tarefas, cadeiras, travadas, atrasadas }) {
    const linhas = cadeiras.map((c) => { const t = tarefas.find((x) => x.responsavel === c.id && !['aguardando', 'espera_vaga', 'travada'].includes(x.estado)); return `**${c.nome}:** ${t ? t.titulo : 'sem tarefa na lista'}`; });
    const esperando = tarefas.filter((t) => t.estado === 'aguardando');
    return { texto: `## Hoje\n${lista(linhas)}\n\n## Atrasadas\n${atrasadas.length ? lista(atrasadas.map((t) => t.titulo)) : 'Nenhuma.'}\n\n## Travadas\n${travadas.length ? lista(travadas.map((t) => `**${t.titulo}:** ${t.motivo}`)) : 'Nenhuma.'}${esperando.length ? `\n\n## Esperando você\n${lista(esperando.map((t) => t.titulo))}` : ''}` };
  },
  async resumir({ feitas, abertas, gasto, confianca, semana }) {
    const esperando = abertas.filter((t) => t.estado === 'aguardando'), travadas = abertas.filter((t) => t.estado === 'travada'), outras = abertas.filter((t) => !['aguardando', 'travada'].includes(t.estado));
    let texto = `## Feito\n${feitas.length ? lista(feitas.map((t) => t.titulo)) : 'Nenhuma tarefa foi concluída hoje.'}\n\n## Esperando você\n${esperando.length ? lista(esperando.map((t) => t.titulo)) : 'Nada.'}`;
    if (travadas.length) texto += `\n\n## Travadas\n${lista(travadas.map((t) => `**${t.titulo}:** ${t.motivo}`))}`;
    if (outras.length) texto += `\n\n## Ainda em aberto\n${lista(outras.map((t) => `${t.titulo} (${ESTADOS[t.estado].toLowerCase()})`))}`;
    texto += `\n\n## Gasto\n${gasto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}. As respostas são prontas, sem IA.`;
    if (confianca.length) texto += `\n\n## Sugestão\n${confianca.map((a) => `As últimas ${CONFIANCA} entregas de “${ACOES[a].nome}” foram aprovadas sem ajuste. Se quiser, esse tipo pode deixar de passar por você. A escolha é sua.`).join('\n')}`;
    if (semana) texto += `\n\n## A semana\n${plural(semana.concluidas.length, 'tarefa concluída', 'tarefas concluídas')} e ${plural(semana.devolucoes, 'devolução', 'devoluções')}.${semana.concluidas.length ? `\n${lista(semana.concluidas.map((t) => t.titulo))}` : ''}\n\n## O que melhorar\n${semana.devolucoes > semana.concluidas.length ? 'Muitas entregas voltaram. Vale descrever melhor as tarefas antes de começar.' : travadas.length ? 'Há tarefa travada na virada da semana. Vale decidir o que falta logo na segunda.' : 'Nada fora do combinado.'}`;
    return { texto };
  },
};

export const FONTES = { prontas };

/** Entrega o pedido à fonte de quem ocupa a cadeira. */
export function criarRespostas(fontes = FONTES) {
  return { pedir(metodo, cadeira, contexto) { const f = fontes[cadeira.ocupante]; if (!f) return Promise.reject(new Error(`Ninguém responde por esta cadeira (${cadeira.ocupante}).`)); return f[metodo]({ ...contexto, cadeira }); } };
}
