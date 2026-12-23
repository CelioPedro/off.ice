// Tudo que pode ser ajustado em um personagem. O montador monta a tela a partir daqui; head.js e person.js leem os valores.
// Medidas vão de -1 a 1; 0 é o traço médio.
export const MEDIDAS = {
  Rosto: [
    ['rosto.largura', 'Largura do rosto'], ['rosto.comprimento', 'Comprimento'], ['rosto.maxilar', 'Mandíbula'], ['rosto.queixo', 'Largura do queixo'], ['rosto.queixoFrente', 'Queixo para a frente'],
    ['rosto.bochecha', 'Bochechas'], ['rosto.macas', 'Altura das maçãs'], ['rosto.testa', 'Altura da testa'], ['rosto.arcada', 'Osso da sobrancelha'], ['rosto.orelha', 'Orelhas'], ['rosto.idade', 'Marcas de idade', 0],
  ],
  Olhos: [
    ['rosto.olhoTamanho', 'Tamanho'], ['rosto.olhoDistancia', 'Distância'], ['rosto.olhoAltura', 'Altura'], ['rosto.olhoInclinacao', 'Inclinação'], ['rosto.olhoAbertura', 'Abertura'],
    ['rosto.sobAltura', 'Altura da sobrancelha'], ['rosto.sobArco', 'Arco da sobrancelha'], ['rosto.sobInclinacao', 'Inclinação da sobrancelha'], ['rosto.sobGrossura', 'Grossura da sobrancelha'],
  ],
  Nariz: [['rosto.narizLargura', 'Largura'], ['rosto.narizComprimento', 'Comprimento'], ['rosto.narizProjecao', 'Projeção'], ['rosto.narizPonte', 'Curva da ponte'], ['rosto.narizPonta', 'Ponta para cima']],
  Boca: [['rosto.bocaLargura', 'Largura'], ['rosto.bocaAltura', 'Altura'], ['rosto.labioCima', 'Lábio de cima'], ['rosto.labioBaixo', 'Lábio de baixo'], ['rosto.sorriso', 'Cantos da boca']],
  Corpo: [['corpo.altura', 'Altura'], ['corpo.peso', 'Peso'], ['corpo.ombros', 'Ombros'], ['corpo.pescoco', 'Pescoço'], ['corpo.bracos', 'Braços']],
};

export const PELES = {
  porcelana: { base: '#f0c9ae', sombra: '#b07c62', luz: '#ffe9d8', corado: '#e58b7c' },
  clara: { base: '#e2ad8a', sombra: '#9c6145', luz: '#fbd7ba', corado: '#d9705c' },
  bege: { base: '#d9a17c', sombra: '#93583c', luz: '#f7cfae', corado: '#d9705c' },
  oliva: { base: '#c59468', sombra: '#80522f', luz: '#ebc297', corado: '#c96a50' },
  morena: { base: '#b9774f', sombra: '#7a3f29', luz: '#e9ab7e', corado: '#c9564a' },
  castanha: { base: '#8f5838', sombra: '#55301f', luz: '#c08559', corado: '#a84c40' },
  escura: { base: '#70422c', sombra: '#3f2016', luz: '#a86c48', corado: '#93423a' },
  retinta: { base: '#4f2e21', sombra: '#2a1510', luz: '#82523b', corado: '#7a3530' },
};
export const CABELOS = { preto: ['#120c0c', '#43343a'], castanho: ['#2c140b', '#7d3f20'], mel: ['#6a3d18', '#cf9650'], ruivo: ['#5c2410', '#c4602c'], loiro: ['#a0743a', '#f4d68c'], grisalho: ['#6d7078', '#e6e7ea'], vinho: ['#3a0f1e', '#9c2f50'], azul: ['#14304a', '#4f9ac4'], rosa: ['#8f3a64', '#f09ac0'] };
export const OLHOS = { mel: ['#d79a3c', '#8f5218', '#3a1c08'], castanho: ['#8a5a34', '#5a3419', '#22110a'], preto: ['#4a2c1c', '#2c170d', '#120806'], verde: ['#86a860', '#4d7038', '#1d2f14'], azul: ['#7fb0c4', '#3f7690', '#17303d'], cinza: ['#a9b4b8', '#6b7a80', '#2b3438'] };
export const ROUPAS = ['#fbf4e6', '#eeb02f', '#cf3f63', '#2f5f59', '#c4663f', '#22302f', '#5fb3ac', '#8c3f5e', '#3c5b7c', '#5b4636', '#8fa6c9', '#7c6bb0'];

export const OPCOES = {
  'cabelo.estilo': ['Penteado', { coque: 'Coque', rabo: 'Rabo de cavalo', longo: 'Longo', chanel: 'Chanel', cachos: 'Cachos', ondulado: 'Ondulado', topete: 'Topete', raspado: 'Raspado' }],
  barba: ['Barba', { '': 'Sem barba', rala: 'Por fazer', bigode: 'Bigode', cavanhaque: 'Cavanhaque', cheia: 'Cheia' }],
  'oculos.forma': ['Óculos', { '': 'Sem óculos', redondo: 'Redondos', quadrado: 'Quadrados' }],
  extra: ['Na cabeça', { '': 'Nada', headset: 'Headset', fones: 'Fones' }],
  'roupa.tipo': ['Peça de cima', { aberta: 'Camisa aberta', camiseta: 'Camiseta', moletom: 'Moletom' }],
  'roupa.manga': ['Mangas', { curta: 'Curtas', dobrada: 'Dobradas', longa: 'Longas' }],
};

export const ler = (o, caminho) => caminho.split('.').reduce((a, k) => a?.[k], o);
export function gravar(o, caminho, valor) { const k = caminho.split('.'), fim = k.pop(); let a = o; for (const x of k) { if (typeof a[x] !== 'object' || !a[x]) a[x] = {}; a = a[x]; } a[fim] = valor; return o; }

/** Sorteia uma pessoa coerente: traços em curva, para os extremos serem raros. */
export function sortear(atual) {
  const r = () => Math.random(), um = (l) => l[Math.floor(r() * l.length)], curva = (f) => +Math.max(-1, Math.min(1, (r() + r() + r() - 1.5) * f)).toFixed(2), n = structuredClone(atual), traco = r() < 0.5;
  n.rosto = {}; for (const g of ['Rosto', 'Olhos', 'Nariz', 'Boca']) for (const [k] of MEDIDAS[g]) gravar(n, k, curva(1.5));
  const idade = r() < 0.3 ? r() : 0; n.rosto.idade = +idade.toFixed(2);
  const jovens = Object.keys(CABELOS).filter((k) => k !== 'grisalho'), cor = CABELOS[idade > 0.45 ? 'grisalho' : um(jovens)];
  n.pele = { ...um(Object.values(PELES)) }; n.olhos = [...um(Object.values(OLHOS))]; n.cabelo = { estilo: um(traco ? ['coque', 'rabo', 'longo', 'chanel', 'cachos'] : ['topete', 'ondulado', 'raspado', 'cachos']), cor: cor[0], luz: cor[1] }; n.sobrancelha = { cor: cor[0] };
  n.cilios = traco; n.brincos = traco && r() < 0.6; n.colar = traco && r() < 0.5; n.barba = traco ? '' : um(['', '', 'rala', 'bigode', 'cavanhaque', 'cheia']); n.oculos = r() < 0.35 ? { forma: um(['redondo', 'quadrado']), cor: um(['#2a2220', '#cf3f63', '#2f5f59']) } : null;
  n.batom = traco ? um(['#b84c4c', '#a8345a', '#c4665a']) : ''; n.sombraOlho = ''; n.extra = '';
  n.corpo = { ...n.corpo, busto: traco, altura: curva(1.3), peso: curva(1.4), ombros: +(curva(1) + (traco ? -0.2 : 0.4)).toFixed(2), pescoco: curva(1), bracos: curva(1) };
  n.roupa = { tipo: um(['aberta', 'camiseta', 'moletom']), cor: um(ROUPAS), baixo: um(['#fbf4e6', '#22302f']), manga: um(['curta', 'dobrada', 'longa']) }; n.calca = um(['#3c5b7c', '#2c3a4a', '#5b4636', '#fbf4e6', '#3b3f4a']); n.tenis = um(ROUPAS);
  return n;
}

/** Modelo para um novo colaborador. */
export const NOVO = {
  nome: '', pele: PELES.oliva, cabelo: { estilo: 'ondulado', cor: CABELOS.castanho[0], luz: CABELOS.castanho[1] }, sobrancelha: { cor: CABELOS.castanho[0] }, olhos: OLHOS.castanho, batom: '', sombraOlho: '', cilios: false,
  rosto: {}, corpo: {}, barba: '', oculos: null, extra: '', roupa: { tipo: 'camiseta', cor: '#2f5f59', baixo: '#fbf4e6', manga: 'curta' }, calca: '#3c5b7c', tenis: '#fbf4e6',
};
