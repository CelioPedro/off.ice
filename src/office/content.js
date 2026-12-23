import { SETORES } from './setores.js';

// Todos os textos do escritório. Os dos setores ficam em setores.js. Nomes, serviços e contatos são provisórios: edite só este arquivo.
export const PESSOA = 'Lia';
export const IA = 'Nix';
const CAIO = 'Caio', DORA = 'Dora', TEO = 'Téo', MAYA = 'Maya';

// Para onde vai o formulário de contato. Vazio: a demonstração monta o recado e avisa que nada foi enviado.
// whatsapp só com números, com país e DDD (ex.: '5511999999999'); email, o endereço que recebe.
export const CONTATO = { whatsapp: '', email: '' };
const INTERESSES = ['Escritório Vivo', 'Marca e design', 'Marketing', 'Software', 'IA e automação', 'Dados', 'Outro'];

/** Passeio guiado: cada parada enquadra um lugar e conta o que acontece ali. cidade: a parada é a visão macro. */
export const PASSEIO = [
  { id: 's-recepcao', titulo: 'Bem-vindo à off.ice', texto: 'Esta é a recepção. Atrás dela ficam os setores, cada um com pessoas e IAs. Vamos seguir o caminho que um projeto faz aqui dentro.' },
  { id: 's-comercial', titulo: 'Tudo começa no Comercial', texto: `Vitor entende o momento da sua empresa e monta a proposta. ${CAIO} cuida do briefing e fica com você até a entrega. O Bip, IA de triagem, organiza os recados para os dois.` },
  { id: 's-estrategia', titulo: 'Estratégia: para quem e como', texto: 'Dora e Sofia definem público, mensagem e como medir o resultado. A Lume, IA de pesquisa, levanta concorrentes e referências.' },
  { id: 's-criacao', titulo: 'Criação: a marca ganha forma', texto: 'Gil dirige a arte, Lia desenha e Júlia anima. O Nix, IA de layout, propõe variações, e nenhuma peça sai sem a aprovação de uma pessoa.' },
  { id: 's-dev', titulo: 'Desenvolvimento em sprint', texto: 'O time da Bia constrói sites, sistemas e aplicativos em ciclos curtos. O quadro na parede é a sprint desta simulação: as tarefas mudam de coluna enquanto você olha.' },
  { id: 's-trafego', titulo: 'Marketing: lançar e medir', texto: 'Leo cuida dos anúncios e Maya das redes. O Eco, IA de métricas, acompanha os números e avisa quando algo pede ajuste.' },
  { id: 's-operacoes', titulo: 'Operações: nada se perde', texto: 'Rui leva cada projeto de um setor ao outro e cuida dos prazos. Helena fecha contratos, contas e a entrega final.' },
  { cidade: true, titulo: 'O ecossistema lá fora', texto: 'Ao redor da sede ficam os clientes. Cada prédio é um projeto em andamento, e quando ele muda de etapa um drone sai da sede para fazer a entrega. Os clientes são fictícios.' },
  { cidade: true, fim: true, titulo: 'Quer ver a sua empresa assim?', texto: 'O Escritório Vivo monta a sua empresa em 3D: seus setores, sua equipe como personagens e as IAs de apoio, com cada tarefa à vista do pedido à entrega.' },
];

/** Reunião em primeira pessoa: o que a Lia diz e o que aparece na TV. `{nome}` vira o nome do visitante. */
export const REUNIAO = {
  chegada: 'Oi, {nome}! Que bom te receber. Eu sou a Lia, designer aqui da off.ice. Sente-se, por favor, e eu te mostro como trabalhamos.',
  slides: [
    { sobre: 'Reunião de hoje', titulo: 'Bem-vindo, {nome}', texto: 'Quem somos, como trabalhamos e como a sua empresa ficaria aqui dentro.', fala: 'Preparei uma conversa curta, com cinco telas. Pode avançar no seu ritmo e olhar em volta quando quiser.' },
    { sobre: 'O que fazemos', titulo: 'Do logotipo ao sistema', itens: [['Marca e design', 'Identidade, campanhas, telas e vídeo'], ['Marketing', 'Anúncios, redes, conteúdo e resultados'], ['Software e IA', 'Sites, sistemas, aplicativos e automações']], fala: 'São três frentes trabalhando no mesmo andar. Por isso a marca, a campanha e o site saem falando a mesma língua.' },
    { sobre: 'Como trabalhamos', titulo: 'Pessoas decidem, IAs adiantam', itens: [['A IA prepara', 'Pesquisa, variações, testes e resumos'], ['Uma pessoa avalia', 'Escolhe, ajusta e responde pela qualidade'], ['Você acompanha', 'Cada etapa à vista, do pedido à entrega']], fala: 'As IAs fazem o trabalho repetitivo. Nenhuma peça chega até você sem passar pelos olhos de alguém da equipe.' },
    { sobre: 'Escritório Vivo', titulo: 'A sua empresa em 3D', itens: [['Seus setores', 'A planta segue a sua operação'], ['Sua equipe', 'Cada pessoa vira um personagem'], ['Suas tarefas', 'O andamento aparece no próprio escritório']], fala: 'Este escritório que você visitou pode ser o seu, {nome}, com os seus setores e a sua equipe.' },
    { sobre: 'Próximos passos', titulo: 'Vamos falar da sua empresa?', texto: 'Conte o que você precisa. A gente entende o momento do negócio e monta um caminho junto com você.', fala: 'É isso! Se fizer sentido para você, deixe seu contato que a conversa continua com o Vitor, do Comercial.', fim: true },
  ],
};

const lista = (itens) => `<ul>${itens.map((i) => `<li>${i}</li>`).join('')}</ul>`;
const SERVICOS = lista(['Identidade visual', 'Peças de campanha', 'Telas de site e aplicativo']);
const EXEMPLO = '<p class="nota">Personagem de exemplo. Aqui entram nome, foto e cargo de alguém da equipe.</p>';
const parceiro = (titulo, [id, nome]) => `<h3>${titulo}</h3><div class="atalhos"><button data-abrir="${id}">${nome}</button></div>`;
/** ficha de uma pessoa; o lugar dela no andar vem de team.js */
const pessoa = (nome, cargo, texto, servicos, ajuda, vivo) => ({
  rotulo: `${nome}, ${cargo.toLowerCase()}`, tipo: 'pessoa', titulo: nome, cargo, raio: 0.95,
  html: `<p>${texto}</p>${vivo ? '<p class="agora"><i class="luz"></i><span data-agora></span></p>' : ''}<h3>${vivo ? 'O que faz no time' : 'O que faz por você'}</h3>${lista(servicos)}${ajuda ? parceiro('Trabalha com', ajuda) : ''}${EXEMPLO}`,
});
/** ficha de uma IA; quem aprova vem sempre no cartão */
const ia = (nome, funcao, cargo, texto, faz, dono) => ({
  rotulo: `${nome}, ${funcao}`, tipo: 'ia', titulo: nome, cargo, raio: 1.5,
  html: `<p>${texto}</p><p class="agora"><i class="luz"></i><span data-agora></span></p>
    <h3>O que adianta</h3>${lista(faz)}${parceiro('Quem aprova', dono)}
    <h3>A cor da luz mostra o status</h3>
    <ul class="status"><li><i class="luz" data-s="trabalhando"></i>Trabalhando</li><li><i class="luz" data-s="aguardando"></i>Aguardando aprovação</li><li><i class="luz" data-s="livre"></i>Livre</li></ul>
    <p class="nota">Nesta versão o status é uma simulação.</p>`,
});

// ancora: onde fica o ponto; zona: caixa clicável [x, y, z, largura, altura, fundo]; foco: enquadramento da câmera
export const PONTOS = {
  pessoa: pessoa(PESSOA, 'Designer', 'Transforma a direção de arte em marca, peças e telas prontas.', ['Identidade visual', 'Peças de campanha', 'Telas de site e aplicativo'], ['ia', `${IA}, IA de layout`]),
  caio: pessoa(CAIO, 'Atendimento', 'É o primeiro contato. Ouve o que você precisa, organiza o briefing e mantém você informado até a entrega.', ['Primeira conversa e briefing', 'Prazos e andamento do projeto', 'Reuniões de apresentação'], ['bip', 'Bip, IA de triagem']),
  dora: pessoa(DORA, 'Estratégia', 'Transforma o briefing em direção: para quem falar, o que dizer e como medir o resultado.', ['Pesquisa de público e concorrência', 'Posicionamento da marca', 'Planejamento de campanha'], ['lume', 'Lume, IA de pesquisa']),
  maya: pessoa(MAYA, 'Social', 'Leva a campanha às pessoas certas e acompanha o que funciona para ajustar o rumo.', ['Calendário de conteúdo', 'Publicações e comunidade', 'Relatórios de resultado'], ['eco', 'Eco, IA de métricas']),
  vitor: pessoa('Vitor', 'Vendas', 'Conversa com quem está chegando, entende o momento da empresa e monta a proposta certa.', ['Diagnóstico gratuito', 'Proposta e orçamento', 'Plano mensal']),
  sofia: pessoa('Sofia', 'Dados', 'Lê os números e mostra o que eles querem dizer, sem complicação.', ['Painéis de resultado', 'Análise de campanhas', 'Pesquisa com clientes']),
  gil: pessoa('Gil', 'Direção de arte', 'Define o caminho visual de cada projeto e aprova o que sai da Criação.', ['Conceito visual', 'Direção de campanhas', 'Aprovação das peças']),
  julia: pessoa('Júlia', 'Vídeo e animação', 'Dá movimento às marcas, do vídeo curto à animação do logotipo.', ['Vídeos para redes', 'Animação de marca', 'Edição e legendas']),
  leo: pessoa('Leo', 'Tráfego pago', 'Planeja, publica e ajusta os anúncios para o investimento render mais.', ['Anúncios em buscadores e redes', 'Testes de criativos', 'Controle de verba']),
  rui: pessoa('Rui', 'Gestão de projetos', 'Acompanha cada projeto de ponta a ponta. É ele quem leva a pasta de um setor ao outro e cuida dos prazos.', ['Cronograma', 'Passagem entre setores', 'Contato sobre prazos'], null, true),
  helena: pessoa('Helena', 'Financeiro', 'Cuida de contratos, pagamentos e da entrega final.', ['Contratos', 'Notas e pagamentos', 'Fechamento do projeto']),
  bia: pessoa('Bia', 'Product owner', 'Decide o que vem primeiro. Trabalha na própria sala com o cliente e as prioridades, e leva o plano pronto ao time.', ['Ouve o cliente e define prioridades', 'Detalha cada tarefa', 'Apresenta a entrega'], null, true),
  teo: pessoa(TEO, 'Tech lead', 'Responde pela qualidade técnica. Define a arquitetura, revisa o código do time e destrava quem precisa.', ['Arquitetura do sistema', 'Revisão de código', 'Apoio ao time'], ['zip', 'Zip, IA de testes'], true),
  nina: pessoa('Nina', 'Front-end', 'Constrói o que você vê e toca: páginas, telas e animações.', ['Telas e componentes', 'Desempenho e acessibilidade', 'Animações'], null, true),
  davi: pessoa('Davi', 'Back-end', 'Cuida do que acontece por trás: dados, pagamentos e integrações.', ['Banco de dados e regras', 'Pagamentos e integrações', 'Segurança'], null, true),
  iris: pessoa('Íris', 'Qualidade', 'Testa tudo antes de chegar a você, em vários aparelhos, e devolve o que não está bom.', ['Testes em celular e computador', 'Relato de erros', 'Aprovação para publicar'], null, true),
  ia: ia(IA, 'IA de layout', 'Assistente de layout', 'Transforma o briefing em variações de layout. Nenhuma peça sai sem aprovação humana.', ['Três variações por peça', 'Versões para cada formato', 'Organização dos arquivos'], ['pessoa', `${PESSOA}, designer`]),
  bip: ia('Bip', 'IA de triagem', 'Assistente de atendimento', 'Lê os recados que chegam, separa por assunto e prepara um resumo. Quem responde ao cliente é sempre uma pessoa.', ['Triagem de recados', 'Resumo do briefing', 'Lembretes de prazo'], ['caio', `${CAIO}, atendimento`]),
  lume: ia('Lume', 'IA de pesquisa', 'Assistente de estratégia', 'Reúne e cruza informações de público e concorrência para encontrar o que merece atenção.', ['Levantamento de referências', 'Comparação de concorrentes', 'Resumo de pesquisas'], ['dora', `${DORA}, estratégia`]),
  zip: ia('Zip', 'IA de testes', 'Assistente de desenvolvimento', 'Percorre as páginas procurando erros e propõe correções antes de o site ir ao ar.', ['Teste de páginas e formulários', 'Aviso de erros', 'Sugestão de correção'], ['teo', `${TEO}, tech lead`]),
  eco: ia('Eco', 'IA de métricas', 'Assistente de social e tráfego', 'Acompanha as publicações e os anúncios e avisa quando algo pede ajuste.', ['Acompanhamento de campanhas', 'Sugestão de legendas e horários', 'Rascunho de relatórios'], ['maya', `${MAYA}, social`]),
  quadro: {
    rotulo: 'Como trabalhamos', titulo: 'Como trabalhamos',
    ancora: [0.28, 2.3, -3.4], zona: [1.75, 1.62, -3.4, 3.1, 1.2, 0.2], foco: { alvo: [1.7, 1.5, -3.1], raio: 1.9, giro: -0.3 },
    html: `<ol><li><b>Primeiro contato.</b> Vitor e ${CAIO} entendem o pedido e montam a proposta.</li><li><b>Estratégia.</b> ${DORA} e Sofia definem público, mensagem e canais.</li><li><b>Criação.</b> Gil dirige, ${PESSOA} e Júlia criam, e ${IA} monta variações.</li><li><b>Desenvolvimento.</b> O time da Bia constrói em uma sprint.</li><li><b>Lançamento.</b> Leo e ${MAYA}, do Marketing, publicam e divulgam.</li><li><b>Entrega.</b> Helena fecha as contas e entrega os resultados.</li></ol><p>Rui leva cada projeto de uma etapa à outra. As IAs adiantam o trabalho, e uma pessoa sempre decide.</p>${parceiro('Veja acontecendo', ['fluxo', 'Projetos em andamento'])}`,
  },
  projetos: {
    rotulo: 'Projetos', titulo: 'Projetos',
    ancora: [-3.6, 2.85, 2.15], zona: [-3.7, 1.25, 2.15, 0.5, 2.5, 1.9], foco: { alvo: [-3.5, 1.3, 2.1], raio: 1.8, giro: 0.35 },
    html: `<p>Os trabalhos que estão na estante da sala.</p><ul class="projetos"><li data-n="0"></li><li data-n="1"></li><li data-n="2"></li></ul>
      <p class="nota">As peças são ilustrações de exemplo. Aqui entram os projetos da agência.</p>`,
  },
  contato: {
    rotulo: 'Contato', titulo: 'Fale com a agência',
    ancora: [1.92, 1.15, 13.92], zona: [1.9, 0.45, 13.9, 0.9, 0.95, 0.9], foco: { alvo: [1.45, 0.5, 14.2], raio: 1.6, giro: 0 },
    html: `<p>Conte o que você precisa. Vitor, do Comercial, responde e indica quem cuida do seu projeto.</p>
      <form class="contato" novalidate>
        <label>Seu nome<input name="nome" autocomplete="name" required></label>
        <label>Empresa<input name="empresa" autocomplete="organization"></label>
        <label>WhatsApp ou e-mail<input name="retorno" autocomplete="email" required></label>
        <label>Interesse<select name="interesse">${INTERESSES.map((i) => `<option>${i}</option>`).join('')}</select></label>
        <label>Mensagem<textarea name="mensagem" rows="3" placeholder="Opcional"></textarea></label>
        <p class="erro" role="alert"></p>
        <button class="forte" type="submit">Enviar</button>
      </form>
      <div class="enviado" role="status" tabindex="-1" hidden></div>`,
  },
  servicos: {
    rotulo: 'Serviços', titulo: 'O que fazemos', semPonto: true,
    html: `<p>Do primeiro logotipo ao sistema que move a empresa. Cada linha leva ao setor responsável.</p>
      <div class="atalhos catalogo"><button data-abrir="vivo"><b>Escritório Vivo</b> A sua empresa em 3D, com equipe, IAs e processos</button><button data-abrir="s-criacao"><b>Marca e design</b> Identidade, campanhas, interfaces e vídeo</button><button data-abrir="s-trafego"><b>Marketing</b> Anúncios, redes, conteúdo, SEO e e-mail</button><button data-abrir="s-dev"><b>Software</b> Sites, lojas, sistemas e aplicativos</button><button data-abrir="s-dev"><b>IA e automação</b> Agentes e rotinas automáticas</button><button data-abrir="s-estrategia"><b>Dados</b> Painéis, métricas e relatórios</button></div>
      <h3>Também no escritório</h3><div class="atalhos"><button data-abrir="quadro">Como trabalhamos</button><button data-abrir="projetos">Projetos</button><button data-abrir="contato">Contato</button></div>
      <p class="nota">Catálogo provisório.</p>`,
  },
  fluxo: { rotulo: 'Projetos em andamento', titulo: 'Projetos em andamento', semPonto: true, html: '<p>Cada projeto passa por seis etapas. Clique em um para ir até ele.</p><section data-fluxo></section><p class="nota">Projetos e clientes fictícios, para demonstração.</p>' },
  vivo: {
    rotulo: 'Escritório Vivo', titulo: 'Escritório Vivo', semPonto: true,
    html: `<p>O que você está vendo pode ser a sua empresa: setores, pessoas e IAs trabalhando em um lugar só, com cada tarefa visível do pedido à entrega.</p>
      <h3>O que entra</h3>${lista(['Planta com os seus setores', 'Sua equipe transformada em personagens', 'IAs de apoio com aprovação humana', 'Quadros ligados às tarefas reais'])}
      ${parceiro('Quer o seu?', ['contato', 'Fale com a agência'])}<p class="nota">Este escritório é uma demonstração. A ligação com tarefas reais faz parte da próxima etapa.</p>`,
  },
};

PONTOS['s-igaming'] = {
  rotulo: 'Andar de baixo · em obra', titulo: 'Operação iGaming', curto: 'Em obra', tipo: 'setor', obra: true,
  ancora: [6.2, -1.6, 16.2], zona: [6.5, -2, 14.5, 18, 3, 3], foco: { alvo: [7.4, -2.2, 12.6], raio: 5.8, giro: 0.05, polar: 1.3 },
  html: `<p>O andar de baixo está em obra. Ali vai funcionar a operação de iGaming: uma equipe nova, com pessoas e IAs, no mesmo jeito de trabalhar do andar de cima.</p>
    <h3>O que vai ter</h3><ul><li>Operação e atendimento ao jogador</li><li>Gestão de afiliados e campanhas</li><li>Análise de dados e prevenção a fraude</li></ul>
    <p class="nota">Equipe em formação. Ainda não há ninguém trabalhando neste andar.</p>`,
};
const nomeDe = (id) => PONTOS[id].rotulo;
for (const x of SETORES) PONTOS[x.id] = {
  rotulo: x.nome, titulo: x.nome, tipo: 'setor', curto: x.curto, area: x.area,
  html: `<p>${x.texto}</p>${['s-reuniao', 's-recepcao'].includes(x.id) ? '<button class="forte" data-sala>Entrar na sala de reunião</button>' : ''}<section data-agora-setor></section>${x.sprint ? '<section data-sprint></section>' : ''}<h3>O que entrega</h3>${lista(x.servicos)}
    ${x.pessoas.length + x.ias.length ? `<h3>Quem está aqui</h3><div class="atalhos">${[...x.pessoas, ...x.ias].map((id) => `<button data-abrir="${id}">${nomeDe(id)}</button>`).join('')}</div>` : ''}
    <p class="nota">Projetos, clientes e equipe fictícios, para demonstração.</p>`,
};
