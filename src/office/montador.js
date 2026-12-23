import '@fontsource-variable/gabarito';
import './montador.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { C, mat } from './materials.js';
import { add, cyl, chair } from './room.js';
import { carregarMoveis } from './moveis.js';
import { createPerson } from './person.js';
import { useMemo, inMemo } from './sculpt.js';
import { EQUIPE, SEM_MESA } from './team.js';
import FICHAS from './fichas.js';
import { MEDIDAS, OPCOES, PELES, CABELOS, OLHOS, ROUPAS, NOVO, ler, gravar, sortear } from './aparencia.js';

const $ = (s) => document.querySelector(s), el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };
const copia = (o) => structuredClone(o), igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** só a aparência vai para a ficha; lugar, rotina e objeto na mão são do escritório */
const aparencia = ({ id, posto, rotina, detalhe, mao, ...resto }) => copia(resto);

// ---------- palco ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('#palco'), antialias: true });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.NeutralToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#2b4643');
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5; pm.dispose();
const sol = new THREE.DirectionalLight('#ffe2b8', 2.2); sol.position.set(2.2, 4.2, 3.6); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -1.6, right: 1.6, top: 1.8, bottom: -1.2 }); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.012; scene.add(sol);
const contra = new THREE.DirectionalLight('#9fd4ff', 0.9); contra.position.set(-3, 2.5, -3); scene.add(contra, new THREE.HemisphereLight('#dceaf0', '#8a5a38', 0.5));
await carregarMoveis(); add(scene, cyl(1.15, 1.2, 0.08, 72), mat(C.carvalho, 0.6), 0, -0.04, 0); chair(scene, 0, 0, C.petroleo);
const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 40), ctl = new OrbitControls(cam, renderer.domElement);
Object.assign(ctl, { enableDamping: true, enablePan: false, minDistance: 1, maxDistance: 6.5, minPolarAngle: 0.5, maxPolarAngle: 1.62 });
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, PLANOS = { rosto: [1.22, 2.0], corpo: [0.8, 4.6] };
let plano = 'rosto', alvoY = PLANOS.rosto[0], alvoD = PLANOS.rosto[1], indo = true;
cam.position.set(0.55, 1.32, 1.95); ctl.target.set(0, alvoY, 0);
ctl.addEventListener('start', () => { indo = false; });
function enquadrar(p) { if (p === plano) return; plano = p; [alvoY, alvoD] = PLANOS[p]; indo = true; }

useMemo(); // guarda cada parte esculpida: mexer no nariz não refaz a roupa
let pessoa = null, ficha, id, salvo, historia = [], timer = 0, t = 2;
function esculpir(detalhe, passos = 40) {
  const nova = createPerson({ ...copia(ficha), detalhe, mao: null, posto: { x: 0, z: 0, giro: 0, lado: 1 } }); nova.mode = 'posar';
  for (let i = 0; i < passos; i++) nova.update(t, 2 / passos);
  if (pessoa) { scene.remove(pessoa.root); pessoa.root.traverse((o) => { if (o.isMesh && !inMemo(o.geometry)) o.geometry.dispose(); }); }
  pessoa = nova; scene.add(nova.root);
}
let pedido = 0;
/** rascunho imediato enquanto o controle se move; versão final quando ele para */
function redesenhar() { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(() => { esculpir(2.3, 10); clearTimeout(timer); timer = setTimeout(() => esculpir(1.1), 260); }); }

function tamanho() {
  const estreito = innerWidth < 860, painel = estreito ? 0 : 430, baixo = estreito ? innerHeight * 0.56 : 0;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight;
  cam.zoom = estreito ? 0.62 : 1; cam.setViewOffset(innerWidth, innerHeight, painel / 2, baixo / 2, innerWidth, innerHeight); cam.updateProjectionMatrix();
}
addEventListener('resize', tamanho); tamanho();
const relogio = new THREE.Timer(); relogio.connect(document);
renderer.setAnimationLoop((agora) => {
  relogio.update(agora); const dt = Math.min(relogio.getDelta(), 0.05); if (!calmo) t += dt; pessoa?.update(t, dt);
  if (indo) { // aproxima ou afasta conforme a aba, sem mudar o ângulo escolhido
    const k = calmo ? 1 : 1 - Math.exp(-5 * dt), d = cam.position.clone().sub(ctl.target), dist = d.length(), novo = dist + (alvoD - dist) * k; ctl.target.y += (alvoY - ctl.target.y) * k; cam.position.copy(ctl.target).add(d.setLength(novo)); if (Math.abs(novo - alvoD) < 0.004) indo = false;
  }
  ctl.update(); renderer.render(scene, cam);
});

// ---------- controles ----------
const aviso = (texto, erro) => { $('#aviso').textContent = texto; $('#aviso').toggleAttribute('data-erro', !!erro); };
function anotar() { if (!igual(historia.at(-1), ficha)) historia.push(copia(ficha)); if (historia.length > 60) historia.shift(); }
function estado() { $('#desfazer').disabled = !historia.length; $('#salvar').disabled = igual(ficha, salvo); $('#original').disabled = !FICHAS[id]; }
function mudar(caminho, valor, continuo) { if (!continuo) anotar(); gravar(ficha, caminho, valor); aviso(''); estado(); redesenhar(); }

function medida([caminho, rotulo, minimo = -1]) {
  const valor = ler(ficha, caminho) ?? 0, saida = el('output', { textContent: Math.round(valor * 100) }), barra = el('input', { type: 'range', min: minimo, max: 1, step: 0.01, value: valor });
  let mexendo = false; // um arraste inteiro vira um passo só no Desfazer
  barra.oninput = () => { if (!mexendo) { anotar(); mexendo = true; } saida.textContent = Math.round(barra.value * 100); mudar(caminho, +barra.value, true); };
  barra.onchange = () => { mexendo = false; };
  const caixa = el('label', { className: 'medida' }, el('span', { textContent: rotulo }), saida, barra);
  caixa.ondblclick = () => { barra.value = 0; barra.oninput(); barra.onchange(); }; return caixa;
}
function opcoes(caminho, [rotulo, itens] = OPCOES[caminho], usar = (v) => mudar(caminho, v)) {
  const atual = ler(ficha, caminho) ?? '', grupo = el('div', { className: 'escolhas' });
  for (const [v, nome] of Object.entries(itens)) { const b = el('button', { type: 'button', textContent: nome }); b.setAttribute('aria-pressed', v === atual); b.onclick = () => { usar(v); montarAba(); }; grupo.append(b); }
  return el('fieldset', {}, el('legend', { textContent: rotulo }), grupo);
}
/** lista de [nome, cor, valor]; `livre` acrescenta um seletor de cor aberto */
function cores(rotulo, lista, atual, usar, { livre, auto } = {}) {
  const grupo = el('div', { className: 'cores' });
  if (auto) { const b = el('button', { type: 'button', className: 'auto', textContent: auto }); b.setAttribute('aria-pressed', !atual); b.onclick = () => { usar(''); montarAba(); }; grupo.append(b); }
  for (const [nome, cor, valor = cor] of lista) { const b = el('button', { type: 'button', title: nome }); b.style.setProperty('--c', cor); b.setAttribute('aria-label', nome); b.setAttribute('aria-pressed', igual(valor, atual)); b.onclick = () => { usar(valor); montarAba(); }; grupo.append(b); }
  if (livre) { const i = el('input', { type: 'color', value: typeof atual === 'string' && atual ? atual : lista[0][1], title: 'Outra cor' }); i.setAttribute('aria-label', `${rotulo}: outra cor`); i.onchange = () => { usar(i.value); montarAba(); }; grupo.append(i); }
  return el('fieldset', {}, el('legend', { textContent: rotulo }), grupo);
}
const liga = (caminho, rotulo, valor = true) => { const i = el('input', { type: 'checkbox', checked: !!ler(ficha, caminho) }); i.onchange = () => { mudar(caminho, i.checked ? valor : false); montarAba(); }; return el('label', { className: 'liga' }, i, rotulo); };
const simples = (lista) => lista.map((c, i) => [`Cor ${i + 1}`, c]), cap1 = (s) => s[0].toUpperCase() + s.slice(1), medidas = (g) => MEDIDAS[g].map(medida);

const ABAS = {
  Base: ['rosto', () => {
    const nome = el('input', { type: 'text', value: ficha.nome ?? '', maxLength: 40, autocomplete: 'off' }); nome.onchange = () => { mudar('nome', nome.value.trim()); };
    return [el('label', { className: 'campo' }, el('span', { textContent: 'Nome' }), nome), cores('Pele', Object.entries(PELES).map(([n, p]) => [cap1(n), p.base, p]), ficha.pele, (v) => mudar('pele', copia(v))), el('p', { textContent: 'Use as abas para ajustar cada parte. Dois cliques em um controle voltam ao traço médio.' })];
  }],
  Rosto: ['rosto', () => medidas('Rosto')],
  Olhos: ['rosto', () => [cores('Cor dos olhos', Object.entries(OLHOS).map(([n, c]) => [cap1(n), c[0], c]), ficha.olhos, (v) => mudar('olhos', [...v])), ...medidas('Olhos'), liga('cilios', 'Cílios e maquiagem'), cores('Sombra', simples(['#84463c', '#a5707a', '#b8862f', '#5a7f8c', '#6a5490']), ficha.sombraOlho, (v) => mudar('sombraOlho', v), { auto: 'Natural', livre: true }),
    opcoes('oculos.forma', OPCOES['oculos.forma'], (v) => mudar('oculos', v ? { forma: v, cor: ficha.oculos?.cor ?? '#2a2220' } : null)), ...(ficha.oculos ? [cores('Armação', simples(['#2a2220', '#cf3f63', '#2f5f59', '#8c5a2c', '#eeb02f']), ficha.oculos.cor, (v) => mudar('oculos.cor', v), { livre: true })] : [])]],
  Nariz: ['rosto', () => medidas('Nariz')],
  Boca: ['rosto', () => [...medidas('Boca'), cores('Batom', simples(['#b84c4c', '#a8345a', '#c4665a', '#7c2436', '#d9707c']), ficha.batom, (v) => mudar('batom', v), { auto: 'Natural', livre: true }), opcoes('barba')]],
  Cabelo: ['rosto', () => [opcoes('cabelo.estilo'), cores('Cor do cabelo', Object.entries(CABELOS).map(([n, c]) => [cap1(n), c[1], c]), [ficha.cabelo.cor, ficha.cabelo.luz], ([cor, luz]) => { anotar(); ficha.cabelo = { ...ficha.cabelo, cor, luz }; ficha.sobrancelha = { cor }; mudar('cabelo.luz', luz, true); }), cores('Sobrancelhas', Object.entries(CABELOS).slice(0, 6).map(([n, c]) => [cap1(n), c[0]]), ficha.sobrancelha?.cor, (v) => mudar('sobrancelha.cor', v), { livre: true })]],
  Corpo: ['corpo', () => [...medidas('Corpo'), liga('corpo.busto', 'Silhueta com busto')]],
  Roupa: ['corpo', () => [opcoes('roupa.tipo'), cores('Cor da peça', simples(ROUPAS), ficha.roupa.cor, (v) => mudar('roupa.cor', v), { livre: true }), ...(ficha.roupa.tipo === 'aberta' ? [cores('Camiseta por baixo', simples(ROUPAS.slice(0, 6)), ficha.roupa.baixo, (v) => mudar('roupa.baixo', v), { livre: true }), liga('roupa.role', 'Gola alta'), liga('roupa.bolso', 'Bolso com lápis')] : []),
    opcoes('roupa.manga'), cores('Calça', simples(['#3c5b7c', '#2c3a4a', '#5b4636', '#fbf4e6', '#3b3f4a', '#8c3f5e']), ficha.calca, (v) => mudar('calca', v), { livre: true }), cores('Tênis', simples(ROUPAS.slice(0, 8)), ficha.tenis, (v) => mudar('tenis', v), { livre: true }), opcoes('extra'), liga('brincos', 'Brincos de argola'), liga('colar', 'Colar'), liga('pulseiras', 'Pulseiras')]],
};
let aba = 'Base';
function montarAba() { const [p, conteudo] = ABAS[aba], caixa = $('#ajustes'), y = caixa.scrollTop, foco = document.activeElement, i = caixa.contains(foco) ? [...caixa.querySelectorAll('button, input')].indexOf(foco) : -1; caixa.replaceChildren(...conteudo()); caixa.scrollTop = y; if (i >= 0) caixa.querySelectorAll('button, input')[i]?.focus({ preventScroll: true }); enquadrar(p); estado(); }
function abrir(nome, focar) { aba = nome; $('#ajustes').scrollTop = 0; for (const b of $('#abas').children) { const on = b.textContent === nome; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focar) b.focus(); } $('#ajustes').setAttribute('aria-label', nome); montarAba(); }
for (const nome of Object.keys(ABAS)) { const b = el('button', { type: 'button', textContent: nome }); b.setAttribute('role', 'tab'); b.onclick = () => abrir(nome); $('#abas').append(b); }
$('#abas').addEventListener('keydown', (e) => { const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!passo) return; e.preventDefault(); const n = Object.keys(ABAS); abrir(n[(n.indexOf(aba) + passo + n.length) % n.length], true); });

// ---------- pessoas, desfazer e salvar ----------
const todas = [...EQUIPE, ...SEM_MESA];
function carregar(qual) {
  const p = todas.find((x) => x.id === qual); id = p ? p.id : 'novo'; ficha = p ? aparencia(p) : copia(NOVO); salvo = p ? copia(ficha) : null; historia = []; aviso('');
  history.replaceState(null, '', `?id=${id}`); $('#pessoa').value = id; abrir(aba); clearTimeout(timer); esculpir(1.1);
}
const lista = $('#pessoa'); for (const p of todas) lista.append(el('option', { value: p.id, textContent: p.nome || p.id })); lista.append(el('option', { value: 'novo', textContent: 'Novo colaborador' }));
lista.onchange = () => { if (!igual(ficha, salvo) && historia.length && !confirm('Há mudanças não salvas. Trocar mesmo assim?')) { lista.value = id; return; } carregar(lista.value); };
$('#sortear').onclick = () => { anotar(); ficha = sortear(ficha); aviso(''); montarAba(); redesenhar(); };
$('#desfazer').onclick = () => { const a = historia.pop(); if (!a) return; ficha = a; aviso(''); montarAba(); redesenhar(); };
addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'z' && e.target.type !== 'text') { e.preventDefault(); $('#desfazer').click(); } });

let saindo = false; // recarregar depois de salvar não é perder mudanças
async function enviar(alvo, dados, recado) {
  aviso('Salvando'); $('#salvar').disabled = true;
  try {
    const r = await fetch('/__fichas', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: alvo, ficha: dados }) }); if (!r.ok) throw new Error();
    saindo = true; sessionStorage.setItem('recado', JSON.stringify({ recado, ate: Date.now() + 40000 })); history.replaceState(null, '', `?id=${alvo}`);
    aviso('Salvo. Atualizando os modelos'); // quando termina, o servidor recarrega esta página
    setTimeout(() => location.reload(), 20000); // reserva, caso o aviso do servidor não chegue
  } catch { saindo = false; aviso('Não foi possível salvar. Confira se o projeto está rodando com npm run dev.', true); estado(); }
}
$('#salvar').onclick = () => {
  if (!ficha.nome?.trim()) { abrir('Base'); $('#ajustes input')?.focus(); return aviso('Dê um nome à pessoa antes de salvar.', true); }
  const alvo = id !== 'novo' ? id : `${ficha.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 22) || 'pessoa'}-${Date.now().toString(36).slice(-4)}`;
  enviar(alvo, ficha, `Ficha de ${ficha.nome} salva.`);
};
$('#original').onclick = () => { const semMesa = SEM_MESA.some((p) => p.id === id); if (confirm(semMesa ? 'Apagar este colaborador?' : 'Descartar a aparência salva e voltar à original?')) enviar(id, null, semMesa ? 'Colaborador apagado.' : 'Aparência original de volta.'); };
addEventListener('beforeunload', (e) => { if (historia.length && !igual(ficha, salvo) && !saindo) e.preventDefault(); });

carregar(new URLSearchParams(location.search).get('id') ?? EQUIPE[0].id);
if (SEM_MESA.some((p) => p.id === id)) $('#original').textContent = 'Apagar';
lista.addEventListener('change', () => { $('#original').textContent = SEM_MESA.some((p) => p.id === id) ? 'Apagar' : 'Voltar ao original'; });
// o servidor pode recarregar a página mais de uma vez enquanto atualiza os modelos
const { recado, ate } = JSON.parse(sessionStorage.getItem('recado') ?? '{}'); if (recado && Date.now() < ate) aviso(recado);
window.__montador = { get ficha() { return ficha; }, get pessoa() { return pessoa; }, renderer };
