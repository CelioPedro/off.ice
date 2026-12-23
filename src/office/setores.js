// Os setores do escritório: lugar na planta, quem trabalha neles, o que vendem. Textos provisórios.
// area: [x0, x1, z0, z1]
export const SETORES = [
  {
    id: 's-comercial', nome: 'Comercial e atendimento', curto: 'Comercial', area: [-4, 3.05, 5.2, 11.2], cor: '#e8875b', icone: 'bolha', placa: [1.7, 8.4], pessoas: ['vitor', 'caio'], ias: ['bip'],
    texto: 'A porta de entrada. Entende o que você precisa, monta a proposta e acompanha o projeto até a entrega.', servicos: ['Diagnóstico e proposta', 'Gestão da conta', 'Plano mensal de evolução'],
  },
  {
    id: 's-estrategia', nome: 'Estratégia e dados', curto: 'Estratégia', area: [3.25, 8.05, 5.2, 11.2], cor: '#8a6fc4', icone: 'alvo', placa: [6.9, 7.9], pessoas: ['dora', 'sofia'], ias: ['lume'],
    texto: 'Decide o caminho antes de qualquer peça: público, mensagem, canais e como medir o resultado.', servicos: ['Pesquisa e posicionamento', 'Planejamento de campanha', 'Painéis e relatórios'],
  },
  {
    id: 's-criacao', nome: 'Criação', area: [-4, 3.65, -3.5, 3.2], cor: '#e0577f', icone: 'brilho', placa: [1.2, 2.0], piso: null, pessoas: ['gil', 'pessoa', 'julia'], ias: ['ia'], pontos: ['quadro', 'projetos'],
    texto: 'Dá forma à marca e às campanhas, do logotipo à tela do aplicativo.', servicos: ['Identidade visual', 'Peças de campanha', 'Interfaces', 'Vídeo e animação'],
  },
  {
    id: 's-dev', nome: 'Desenvolvimento', curto: 'Dev', area: [3.85, 17.4, -3.5, 3.2], cor: '#2f9e8f', placa: [12.2, -3.4], pessoas: ['bia', 'teo', 'nina', 'davi', 'iris'], ias: ['zip'], sprint: true,
    texto: 'Constrói sites, sistemas e aplicativos em ciclos curtos, com entregas que você acompanha.', servicos: ['Sites e lojas virtuais', 'Sistemas sob medida', 'Aplicativos', 'Integrações e automações com IA'],
  },
  {
    id: 's-trafego', nome: 'Marketing', curto: 'Marketing', area: [8.25, 13.05, 5.2, 11.2], cor: '#e8a92e', icone: 'megafone', placa: [12.1, 8.6], pessoas: ['leo', 'maya'], ias: ['eco'],
    texto: 'Leva a campanha às pessoas certas: anúncios, redes e conteúdo, ajustados pelos resultados.', servicos: ['Anúncios pagos', 'Redes sociais', 'SEO e blog', 'E-mail e WhatsApp'],
  },
  {
    id: 's-operacoes', nome: 'Operações', area: [13.25, 15.95, 5.2, 11.2], cor: '#4a78b8', icone: 'engrenagem', placa: [15.4, 8.2], pessoas: ['rui', 'helena'], ias: [],
    texto: 'Cuida de prazos, contratos e contas para os outros setores trabalharem tranquilos.', servicos: ['Cronograma dos projetos', 'Contratos e pagamentos'],
  },
  // espaços comuns: sem equipe fixa
  {
    id: 's-recepcao', nome: 'Recepção', espaco: true, destaque: true, placa: [-3.2, 14.0], area: [-4, 3.05, 12.6, 15.6], cor: '#8f8c86', pessoas: [], ias: [], pontos: ['contato'],
    texto: 'A entrada da off.ice. Quem chega é recebido aqui e levado ao setor certo.', servicos: [],
  },
  {
    id: 's-reuniao', nome: 'Sala de reunião', curto: 'Reunião', espaco: true, area: [3.25, 8.65, 12.6, 15.6], cor: '#6f6c66', pessoas: [], ias: [],
    texto: 'Onde a equipe recebe clientes, ao vivo ou por vídeo.', servicos: [],
  },
  {
    id: 's-copa', nome: 'Copa', espaco: true, area: [8.8, 13.05, 12.6, 15.6], cor: '#8c5a3c', icone: 'xicara', placa: [10.9, 13.0], pessoas: [], ias: [],
    texto: 'Café, conversa e as melhores ideias que não nascem na mesa.', servicos: [],
  },
  {
    id: 's-estudio', nome: 'Estúdio', espaco: true, area: [13.25, 17.4, 12.6, 15.6], cor: '#cf3f63', pessoas: [], ias: [],
    texto: 'Onde o Marketing grava vídeos, podcasts e conteúdo para as redes.', servicos: ['Vídeos para redes', 'Podcast', 'Transmissões ao vivo'],
  },
];
export const setorDe = (id) => SETORES.find((s) => s.id === id || [...s.pessoas, ...s.ias, ...(s.pontos ?? [])].includes(id))?.id ?? null;