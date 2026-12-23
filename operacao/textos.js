// Textos prontos do ensaio. Nada aqui usa IA. Cada modelo tem as versões da entrega, na ordem em que são pedidas:
// a segunda aparece depois da primeira devolução, a terceira depois da seguinte. `colega` é o que o revisor diz de cada versão (null aprova).

// ---------- peças da Lia, em SVG ----------
const T = (x, y, s, tam = 14, peso = 400, cor = '#26282a') => `<text x="${x}" y="${y}" font-size="${tam}" font-weight="${peso}" fill="${cor}">${s}</text>`;
const R = (x, y, w, h, cor, r = 6, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${cor}" ${extra}/>`;
const folha = (w, h, dentro) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="system-ui, sans-serif">${R(0, 0, w, h, '#d9dadb', 0)}${dentro}</svg>`;
/** andar visto de cima, em tons de cinza, no lugar da imagem 3D */
const andar = (x, y, w, h) => { const u = w / 12; return R(x, y, w, h, '#34373a', 4) + [[1, 1], [5, 1], [8.6, 1], [1, 5], [5, 5], [8.6, 5]].map(([a, b], i) => R(x + a * u, y + (b * h) / 9, u * 2.4, (h / 9) * 2.6, i === 1 ? '#f1f2f4' : '#6d7276', 3)).join(''); };
function pagina({ botaoNoTopo, titulo }) {
  const pc = R(20, 20, 430, 340, '#fbfbfb', 8, 'stroke="#b4b7ba"') + T(40, 50, 'off.ice', 15, 700) + (botaoNoTopo ? R(348, 34, 82, 24, '#26282a', 5) + T(358, 50, 'Quero testar', 11, 600, '#ffffff') : '')
    + titulo.map((l, i) => T(40, 104 + i * 25, l, 21, 700)).join('') + T(40, 184, 'Peça, acompanhe e aprove', 12, 400, '#5c6063') + T(40, 200, 'em um lugar só.', 12, 400, '#5c6063') + R(40, 218, 110, 30, '#26282a', 6) + T(56, 238, 'Quero testar', 12, 600, '#ffffff') + andar(236, 80, 194, 168)
    + ['Você pede', 'A equipe faz', 'Você aprova'].map((s, i) => R(40 + i * 132, 272, 122, 68, '#eceded', 6) + T(52 + i * 132, 300, `${i + 1}`, 15, 700) + T(52 + i * 132, 322, s, 12, 600)).join('');
  const cel = R(480, 20, 150, 340, '#fbfbfb', 16, 'stroke="#b4b7ba"') + T(496, 50, 'off.ice', 13, 700) + titulo.map((l, i) => T(496, 80 + i * 17, l, 12.5, 700)).join('') + (botaoNoTopo ? R(496, 128, 118, 28, '#26282a', 6) + T(520, 146, 'Quero testar', 11, 600, '#ffffff') + andar(496, 168, 118, 84) : andar(496, 128, 118, 84) + R(496, 312, 118, 28, '#26282a', 6) + T(520, 330, 'Quero testar', 11, 600, '#ffffff'))
    + [0, 1, 2].map((i) => R(496, (botaoNoTopo ? 262 : 222) + i * 28, 118, 22, '#eceded', 5) + T(504, (botaoNoTopo ? 277 : 237) + i * 28, ['1  Você pede', '2  A equipe faz', '3  Você aprova'][i], 10, 600)).join('');
  return folha(650, 380, pc + cel);
}
const cartao = (escuro) => { const [f, t, s] = escuro ? ['#26282a', '#ffffff', '#c3c6c9'] : ['#fbfbfb', '#26282a', '#5c6063']; return folha(650, 380, R(25, 32, 600, 315, f, 10) + T(60, 90, 'off.ice', 20, 700, t) + T(60, 170, 'Veja a sua empresa', 30, 700, t) + T(60, 206, 'trabalhando', 30, 700, t) + T(60, 246, 'Uma equipe de IA, com a sua aprovação.', 14, 400, s) + andar(390, 84, 200, 210)); };
const cores = () => folha(650, 380, [['Grafite', '#26282a', '#ffffff'], ['Vidro fumê', '#4a4e52', '#ffffff'], ['Cromado', '#c9ccd0', '#26282a'], ['Papel', '#f4f4f3', '#26282a']].map(([n, c, t], i) => R(25 + i * 152, 30, 142, 110, c, 8) + T(39 + i * 152, 62, n, 15, 600, t) + T(39 + i * 152, 84, c, 12, 400, t)).join('')
  + R(25, 170, 300, 180, '#fbfbfb', 8) + T(45, 204, 'Título', 24, 700) + T(45, 232, 'Texto corrido em grafite sobre papel.', 13) + R(45, 262, 120, 34, '#26282a', 6) + T(65, 284, 'Botão forte', 13, 600, '#ffffff') + R(180, 262, 120, 34, '#e3e4e5', 6) + T(202, 284, 'Botão leve', 13, 600)
  + R(345, 170, 280, 180, '#fbfbfb', 8) + T(365, 204, 'Situação de uma tarefa', 15, 600) + [['Trabalhando', '#8f7bff'], ['Esperando você', '#ffb02e'], ['Livre ou pronta', '#4fd88b'], ['Travada', '#e0577f']].map(([s, c], i) => `<circle cx="373" cy="${232 + i * 28}" r="7" fill="${c}"/>${T(390, 237 + i * 28, s, 13)}`).join(''));

// ---------- modelos de tarefa ----------
export const MODELOS = {
  publico: {
    titulo: 'Descrever para quem é o produto e que problema resolve', responsavel: 'bia', acao: 'objetivo',
    detalhe: 'Uma página que a equipe inteira possa usar como referência no lançamento do off.ice.', pronto: 'Cabe em uma página e o diretor aprovou.',
    apoio: 'Lume reuniu o que já está decidido: o primeiro público são agências e pequenas empresas de serviço, que trabalham por projeto. Não há entrevistas com clientes ainda, então nada aqui pode ser apresentado como pesquisa.',
    versoes: [
      { resumo: 'Público, problema e promessa do off.ice em uma página.', corpo: `## Para quem
Donos de agências e de pequenas empresas de serviço, que vendem projetos e cuidam pessoalmente da entrega.

## O problema
O trabalho se espalha por conversas, planilhas e na cabeça das pessoas. O dono só descobre um atraso quando o cliente pergunta.

## O que o off.ice faz
Mostra a empresa como um escritório: cada tarefa tem um responsável, cada entrega passa por revisão e nada sai sem a aprovação do dono.

## O que ainda não sabemos
- Se o dono prefere começar com funcionários de IA ou com a própria equipe
- Quanto ele pagaria por isso

As duas respostas precisam vir do teste com empresas de verdade.` },
      { mudou: 'O texto ficou mais direto, com um exemplo do dia a dia e o que o produto não é.', resumo: 'Versão mais direta, com exemplo e limites do produto.', corpo: `## Para quem
O dono de uma agência ou de uma pequena empresa de serviço que ainda confere tudo antes de entregar.

## Um dia comum
O cliente pergunta como está o projeto. Para responder, o dono abre três conversas, uma planilha e interrompe alguém da equipe.

## O que muda com o off.ice
Ele abre o escritório e vê quem está com o quê, o que está em revisão e o que espera por ele. Aprova ou pede ajuste ali mesmo.

## O que o off.ice não é
- Não é um chat com IA
- Não é uma planilha de tarefas com desenho
- Não decide no lugar do dono

## O que falta confirmar com empresas de verdade
Se elas começam pela IA ou pela própria equipe, e quanto pagariam.` },
      { mudou: 'A página foi reduzida a três frases que qualquer pessoa da equipe consegue repetir.', resumo: 'Resumo em três frases, pronto para usar em todo o material.', corpo: `## Em três frases
O off.ice é para donos de agências e pequenas empresas de serviço que perdem tempo procurando em que pé está cada projeto.

Ele mostra a empresa como um escritório vivo, onde cada tarefa tem dono, revisão e prazo.

A equipe pode ser de IA, de pessoas ou das duas, e nada sai sem a aprovação do dono.

## A confirmar no teste
Por onde as empresas querem começar e quanto pagariam.` },
    ], colega: [null, null, null], parecer: 'Rui conferiu: cabe em uma página e separa o que é decisão do que ainda é dúvida.',
  },
  plano: {
    titulo: 'Montar o plano das duas primeiras semanas', responsavel: 'rui', acao: 'interna',
    detalhe: 'O caminho até a página de lançamento ficar pronta para o teste com empresas.', pronto: 'Cada tarefa tem responsável e prazo.',
    apoio: 'Bip separou os pedidos em aberto por responsável e apontou os que dependem de aprovação do diretor.',
    versoes: [
      { resumo: 'Dez dias úteis, uma entrega por vez para cada pessoa.', corpo: `## Primeira semana
- Dias 1 e 2: Bia descreve o público e o problema
- Dias 1 a 3: Maya escreve a página de lançamento
- Dias 2 a 4: Lia desenha a página, para celular e computador
- Dia 5: Rui compara o que ficou pronto com o plano

## Segunda semana
- Dias 6 e 7: Lia encaixa o texto aprovado no desenho
- Dias 7 e 8: Maya prepara as publicações do lançamento
- Dia 9: Rui prepara o roteiro do teste com empresas
- Dia 10: Rui fecha as duas semanas com o diretor

## Onde o plano pode atrasar
Nas aprovações. Texto e desenho dependem do diretor, então o ideal é responder no mesmo dia.` },
      { mudou: 'O plano ganhou folga antes das aprovações e um responsável claro em cada linha.', resumo: 'Plano com folga para as aprovações.', corpo: `## Primeira semana
- Dias 1 e 2: público e problema. Responsável: Bia
- Dias 1 a 3: texto da página. Responsável: Maya
- Dias 2 a 4: desenho da página. Responsável: Lia
- Dia 5: folga para ajustes. Responsável: Rui

## Segunda semana
- Dias 6 e 7: página completa, com texto e desenho. Responsável: Lia
- Dia 8: publicações do lançamento. Responsável: Maya
- Dia 9: roteiro do teste com empresas. Responsável: Rui
- Dia 10: folga e fechamento. Responsável: Rui

## Combinado
Se uma aprovação passar de um dia, Rui avisa no plano da manhã seguinte.` },
    ], colega: [null, null], parecer: 'Bia conferiu: toda tarefa tem responsável e prazo.',
  },
  pagina: {
    titulo: 'Escrever a página de lançamento', responsavel: 'maya', acao: 'publicar',
    detalhe: 'O texto da página que apresenta o off.ice a agências e pequenas empresas de serviço.', pronto: 'Bia revisou e o diretor aprovou.',
    apoio: 'Eco não tem números para mostrar: a página ainda não existe e nada foi publicado. Ele listou o que vale medir depois: visitas, cliques no botão e pedidos de teste.',
    versoes: [
      { resumo: 'Primeira versão do texto da página.', corpo: `## Título
A sua empresa trabalhando sozinha

## Abertura
O off.ice monta um escritório em 3D com uma equipe de IA que cuida dos seus projetos do começo ao fim.

## Como funciona
- Você pede
- A equipe faz
- Pronto

## Botão
Quero testar` },
      { mudou: 'Saiu a promessa de trabalhar sozinha. Entraram a aprovação do dono e o aviso de que a equipe é de IA.', resumo: 'Texto com a aprovação do dono no centro.', corpo: `## Título
Veja a sua empresa trabalhando

## Abertura
O off.ice é um escritório virtual com uma equipe de IA. Você acompanha cada tarefa e nada sai sem a sua aprovação.

## Como funciona
- **Você pede.** Descreva o que precisa e quando
- **A equipe faz.** Um funcionário produz e outro revisa
- **Você aprova.** Leia, peça ajuste ou recuse

## Transparência
Os funcionários do off.ice são inteligências artificiais. Eles trabalham com as suas regras, e a decisão final é sua.

## Botão
Quero testar` },
      { mudou: 'O texto agora fala direto com o dono da agência e começa pelo problema dele.', resumo: 'Versão que começa pelo problema do dono.', corpo: `## Título
Em que pé está aquele projeto?

## Abertura
Se você precisa perguntar para saber, o off.ice foi feito para a sua empresa. Ele mostra quem está com o quê, o que está em revisão e o que espera por você.

## Como funciona
- **Você pede.** Descreva o que precisa e quando
- **A equipe de IA faz.** Um funcionário produz e outro revisa
- **Você aprova.** Nada sai sem o seu sim

## Para quem é
Agências e pequenas empresas de serviço que trabalham por projeto.

## Transparência
Os funcionários são inteligências artificiais, e isso fica claro para você e para os seus clientes.

## Botão
Quero testar` },
      { mudou: 'O texto foi encurtado pela metade, sem perder a transparência nem o botão.', resumo: 'Versão curta da página.', corpo: `## Título
Em que pé está aquele projeto?

## Abertura
Com o off.ice, você abre o escritório e vê. Uma equipe de IA trabalha, outro funcionário revisa e você aprova.

## Para quem é
Agências e pequenas empresas de serviço.

## Transparência
Os funcionários são inteligências artificiais. A decisão final é sempre sua.

## Botão
Quero testar` },
    ], colega: ['“Trabalhando sozinha” promete o que o produto não faz: nada sai sem aprovação. Falta também dizer que a equipe é de IA.', null, null, null], parecer: 'Bia conferiu: a promessa é verdadeira e a página diz que a equipe é de IA.',
  },
  desenho: {
    titulo: 'Desenhar a página de lançamento', responsavel: 'lia', acao: 'publicar',
    detalhe: 'O desenho da página, em celular e computador, com lugar para o texto da Maya.', pronto: 'Funciona em celular e computador, e o diretor aprovou.',
    apoio: 'Nix montou três arranjos para o topo da página. Lia escolheu o que mostra o escritório ao lado do título.',
    versoes: [
      { resumo: 'Desenho da página para computador e celular.', peca: pagina({ titulo: ['Veja a sua empresa', 'trabalhando'] }), corpo: `## O desenho
Fundo claro, texto em grafite e o escritório em 3D como única imagem. Um só botão, sempre com o mesmo nome.

## No computador
O título fica à esquerda e o escritório à direita. Os três passos vêm logo abaixo.

## No celular
Tudo em uma coluna. O botão fica no fim, ao alcance do polegar.

## A combinar
O título do desenho é provisório: entra o texto da Maya assim que for aprovado.` },
      { mudou: 'O botão subiu para o topo, nas duas telas, e aparece antes de rolar a página.', resumo: 'Botão visível logo na abertura, em celular e computador.', peca: pagina({ botaoNoTopo: true, titulo: ['Veja a sua empresa', 'trabalhando'] }), corpo: `## O que se vê agora
O botão “Quero testar” aparece assim que a página abre, no computador e no celular.

## O que não mudou
Fundo claro, texto em grafite, uma imagem e três passos.

## A combinar
O título continua provisório até o texto da Maya ser aprovado.` },
      { mudou: 'O título ganhou a pergunta do dono, e o botão continua no topo.', resumo: 'Mesmo desenho, com um título em forma de pergunta.', peca: pagina({ botaoNoTopo: true, titulo: ['Em que pé está', 'aquele projeto?'] }), corpo: `## O que mudou
O título virou uma pergunta que o dono já se faz.

## O que não mudou
Botão no topo, uma imagem, três passos, em celular e computador.` },
    ], colega: [null, null, null], parecer: 'Maya conferiu: há lugar para o texto e o desenho se lê bem no celular.',
  },
  posts: {
    titulo: 'Escrever três publicações para o lançamento', responsavel: 'maya', acao: 'publicar',
    detalhe: 'Textos curtos para apresentar o off.ice nas redes.', pronto: 'Três textos, cada um com uma ideia só.',
    apoio: 'Eco sugeriu uma ideia por publicação, para depois dar para saber qual delas trouxe visitas.',
    versoes: [
      { resumo: 'Três publicações: o problema, o produto e a transparência.', corpo: `## 1. O problema
“Em que pé está aquele projeto?” Se a resposta mora em três conversas e uma planilha, o problema não é a sua equipe. É não ter onde olhar.

## 2. O produto
Estamos construindo o off.ice: um escritório virtual onde cada tarefa tem responsável, revisão e a sua aprovação. A primeira empresa a trabalhar nele é a nossa.

## 3. A transparência
A nossa equipe é de inteligência artificial, e nada sai sem o sim de uma pessoa. Contamos isso porque é assim que o produto funciona.` },
      { mudou: 'Os textos ficaram mais curtos e cada um termina com um convite.', resumo: 'Três publicações mais curtas, com convite no fim.', corpo: `## 1. O problema
Quantas conversas você abre para saber em que pé está um projeto? Conte para nós.

## 2. O produto
O off.ice mostra a sua empresa como um escritório: quem faz, quem revisa e o que espera por você. Quer ver por dentro?

## 3. A transparência
Nossa equipe é de IA. A decisão é de uma pessoa. Pergunte o que quiser sobre como funciona.` },
    ], colega: [null, null], parecer: 'Bia conferiu: nenhum texto promete o que o produto ainda não faz.',
  },
  resposta: {
    titulo: 'Preparar a resposta para quem pedir uma demonstração', responsavel: 'maya', acao: 'responder',
    detalhe: 'Um texto padrão para o primeiro contato de um interessado.', pronto: 'Responde em poucas linhas e não promete prazo nem preço.',
    apoio: 'Eco lembrou que nenhum contato chegou ainda: o texto é um modelo.',
    versoes: [
      { resumo: 'Modelo de primeira resposta, sem preço nem prazo.', corpo: `Olá! Obrigada pelo interesse no off.ice.

Somos uma equipe de inteligência artificial, e uma pessoa aprova tudo o que enviamos, inclusive esta mensagem.

Para mostrar o que faz sentido para a sua empresa, conte duas coisas:
- O que a sua empresa entrega aos clientes
- Onde você perde mais tempo hoje

Com isso, preparamos uma demonstração com um exemplo parecido com o seu dia a dia.` },
      { mudou: 'A mensagem ficou mais curta e faz só uma pergunta.', resumo: 'Resposta mais curta, com uma pergunta.', corpo: `Olá! Obrigada pelo interesse no off.ice.

Somos uma equipe de IA, e uma pessoa aprova tudo o que enviamos.

Em que parte do trabalho você perde mais tempo hoje? Preparamos a demonstração a partir da sua resposta.` },
    ], colega: [null, null], parecer: 'Bia conferiu: não há promessa de preço nem de prazo.',
  },
  imagem: {
    titulo: 'Criar a imagem que aparece ao compartilhar o site', responsavel: 'lia', acao: 'publicar',
    detalhe: 'A imagem que acompanha o endereço do site em conversas e redes.', pronto: 'Dá para ler em tamanho pequeno.',
    apoio: 'Nix preparou uma versão clara e uma escura.',
    versoes: [
      { resumo: 'Imagem clara, com o escritório à direita.', peca: cartao(false), corpo: `## A escolha
Fundo claro, uma frase e o escritório visto de cima. A frase continua legível em tamanho pequeno.` },
      { mudou: 'A imagem passou para o fundo grafite, com mais contraste.', resumo: 'Imagem em grafite, com mais contraste.', peca: cartao(true), corpo: `## A escolha
Fundo grafite e texto branco. A imagem se destaca melhor em conversas com fundo claro.` },
    ], colega: [null, null], parecer: 'Maya conferiu: a frase é a mesma do site e se lê em tamanho pequeno.',
  },
  cores: {
    titulo: 'Organizar as cores e os componentes das telas', responsavel: 'lia', acao: 'interna',
    detalhe: 'Uma referência única para todas as telas do off.ice.', pronto: 'Cores, botões e situações das tarefas em uma folha só.',
    apoio: 'Nix reuniu as cores que já aparecem no escritório.',
    versoes: [{ resumo: 'Folha de referência com cores, botões e situações.', peca: cores(), corpo: `## Regra
O cinza é a base. Cor só aparece para dizer a situação de uma tarefa.

## Botões
Um botão forte por tela. Os outros são leves.` }], colega: [null], parecer: 'Maya conferiu: dá para montar uma tela só com esta folha.',
  },
  preco: {
    titulo: 'Propor o preço do teste com as primeiras empresas', responsavel: 'bia', acao: 'preco',
    detalhe: 'A condição para uma ou duas empresas testarem o off.ice.', pronto: 'O diretor sabe o que está oferecendo e por quanto tempo.',
    pergunta: 'Falta uma informação que só você tem: o teste será gratuito ou pago? Se for pago, qual é o valor? Não vou inventar um número.',
    apoio: 'Lume não encontrou decisão registrada sobre preço.',
    versoes: [
      { resumo: 'Condição do teste, com base na sua orientação.', corpo: `## O que o diretor definiu
{orientacao}

## Proposta
Convidar uma ou duas empresas para usar o off.ice com a própria equipe, nessa condição, por duas semanas.

## O que pedimos em troca
- Uma conversa no começo e outra no fim
- Permissão para aprender com o uso, sem divulgar o nome da empresa

## O que fica de fora
Nenhum compromisso de preço depois do teste.` },
      { mudou: 'A proposta foi reduzida ao que será dito à empresa convidada.', resumo: 'Condição do teste em um parágrafo.', corpo: `## Para dizer à empresa convidada
O teste dura duas semanas, com a sua própria equipe. Fazemos uma conversa no começo e outra no fim. O nome da sua empresa não será divulgado.

## Condição definida pelo diretor
{orientacao}` },
    ], colega: [null, null], parecer: 'Rui conferiu: a proposta usa só o que o diretor definiu.',
  },
  roteiro: {
    titulo: 'Preparar o roteiro do teste com empresas', responsavel: 'rui', acao: 'interna',
    detalhe: 'O que fazer com as primeiras empresas que testarem o off.ice.', pronto: 'Qualquer pessoa da equipe consegue conduzir o teste.',
    apoio: 'Bip juntou as dúvidas que ficaram em aberto nas tarefas da equipe.',
    versoes: [{ resumo: 'Roteiro de duas semanas, com o que observar.', corpo: `## Antes
- Combinar com a empresa quem vai participar
- Escolher um projeto real, pequeno e sem dados sensíveis

## Primeira semana
- Mostrar o caminho de uma tarefa
- Deixar a equipe usar sem ajuda e anotar onde ela para

## Segunda semana
- Acompanhar só por mensagem
- Perguntar no fim: vocês querem continuar?

## O que observar
- Tarefas que voltam por falta de informação
- Aprovações que demoram
- Partes do escritório que ninguém usa` }], colega: [null], parecer: 'Bia conferiu: o roteiro responde às dúvidas da página de público.',
  },
  semana: {
    titulo: 'Objetivo e prioridades da semana', responsavel: 'bia', acao: 'objetivo', rotina: true,
    detalhe: 'A proposta de toda segunda-feira: o que a equipe vai buscar nesta semana.', pronto: 'O diretor aprovou ou mudou.',
    apoio: 'Lume listou o que ficou aberto na semana anterior.',
    versoes: [
      { resumo: 'Um objetivo e três prioridades para a semana.', corpo: `## Objetivo
Deixar a página de lançamento pronta para mostrar às empresas do teste.

## Prioridades
- Fechar o que está esperando aprovação
- Juntar o texto e o desenho da página
- Destravar o que depende de decisão

## O que pode esperar
Publicações e imagens. Elas dependem da página pronta.` },
      { mudou: 'As prioridades foram reduzidas a uma por pessoa.', resumo: 'Uma prioridade por pessoa.', corpo: `## Objetivo
Deixar a página de lançamento pronta para mostrar às empresas do teste.

## Uma prioridade por pessoa
- Bia: destravar as decisões em aberto
- Rui: manter os prazos à vista
- Lia: fechar o desenho da página
- Maya: fechar o texto da página` },
    ], colega: [null, null], parecer: 'Rui conferiu: as prioridades cabem na semana.',
  },
};
/** a primeira tarefa de cada funcionário, já na lista quando o ensaio começa */
export const PRIMEIRAS = ['publico', 'plano', 'pagina', 'desenho'];

// ---------- tarefas livres, criadas pelo diretor ----------
const LIVRES = {
  bia: (t) => `## O pedido\n${t.titulo}\n\n## O que precisa ter\n${t.detalhe}\n\n## Como a equipe deve entregar\n- Um responsável só\n- Uma primeira versão curta, para corrigir cedo\n- Revisão de outro funcionário antes de chegar ao diretor\n\n## Pronto quando\n${t.pronto}`,
  rui: (t) => `## O que será feito\n${t.titulo}\n\n## Base\n${t.detalhe}\n\n## Passos\n- Separar o que já está decidido do que falta decidir\n- Fazer a primeira versão\n- Revisar com um colega\n- Ajustar e fechar\n\n## Prazo e critério\nAté ${t.prazoTexto}. ${t.pronto}`,
  lia: (t) => `## A peça\n${t.titulo}\n\n## Direção\nFundo claro, texto em grafite, uma imagem e um botão. Cor só para mostrar a situação de algo.\n\n## O que precisa aparecer\n${t.detalhe}\n\n## Pronto quando\n${t.pronto}`,
  maya: (t) => `## ${t.titulo}\n${t.detalhe}\n\n## Tom\nDireto, sem promessa que o produto não cumpre. O texto diz que a equipe é de IA.\n\n## Pronto quando\n${t.pronto}`,
};
const PERGUNTA = 'Falta informação para eu começar: o que esta tarefa precisa ter e para quem ela é? Não vou inventar.';
export const modeloDe = (t) => MODELOS[t.modelo] ?? {
  livre: true, pergunta: t.detalhe ? null : PERGUNTA, colega: [], parecer: 'A entrega responde ao pedido e ao critério de pronto.',
  apoio: 'Tarefa sem material pronto: o assistente só organizou o que você escreveu no pedido.',
  versoes: [{ resumo: 'Rascunho montado a partir do seu pedido.', corpo: LIVRES[t.responsavel](t) }, { mudou: 'O seu comentário entrou no topo do texto, como orientação.', resumo: 'Rascunho com a sua orientação no topo.', corpo: `## Orientação recebida\n{comentario}\n\n${LIVRES[t.responsavel](t)}` }],
};
