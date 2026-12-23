import '@fontsource-variable/gabarito';
import './ui.css';
import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { C, STATUS, canvasTexture, drawLayout } from './materials.js';
import { createRoom } from './room.js';
import { carregarMoveis } from './moveis.js';
import { createPerson } from './person.js';
import { createRobot } from './robot.js';
import { EQUIPE } from './team.js';
import { AIS, createDuty } from './ais.js';
import { playTape, stopTape, soGestos } from './sculpt.js';
import { load } from './tape.js';
import { createStory, createScreens } from './story.js';
import { PONTOS, PASSEIO, CONTATO, REUNIAO } from './content.js';
import { SETORES, setorDe } from './setores.js';
import { createSprint, COLUNAS } from './sprint.js';
import { createFluxo, ETAPAS } from './fluxo.js';
import { PROJETOS } from './projetos.js';
import { createIdas } from './idas.js';
import { setTransito } from './passeio.js';
import { createCidade } from './cidade.js';

const $ = (s, r = document) => r.querySelector(s);
const ui = {
  canvas: $('#cena'), pontos: $('#pontos'), painel: $('#painel'), corpo: $('#painel-corpo'), titulo: $('#painel-titulo'),
  cargo: $('#painel-cargo'), agora: $('#agora'), voltar: $('#voltar'), pausa: $('#pausa'), alternar: $('#alternar'),
};
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = () => innerWidth < 760;
// modo de operação (/operacao): a mesma sala, movida pelo banco de dados local. Só existe no servidor de desenvolvimento
const OPERA = import.meta.env.DEV && new URLSearchParams(location.search).has('operacao'); let opera = null;
if (OPERA) { document.body.classList.add('operacao'); document.title = 'off.ice: operação'; $('#marca span').textContent = 'Operação'; }
const PAINEL = OPERA ? 446 : 400;

// ---------- painel (funciona com ou sem 3D) ----------
// situação de cada IA, pelo id do ponto
const situacao = { ia: { s: 'livre', text: '' } };
let vista = null, sprint = null, fluxo = null, idas = null; // vista: setor em que a câmera está; null é o escritório inteiro
let open = null, opener = null, focusCamera = () => {}, modo = 'escritorio', irEscritorio = () => {}; // modo: escritório ou cidade
let guiado = false, sairPasseio = () => {}, fecharBoasVindas = () => {}; // passeio guiado em curso; os dois só existem com o 3D
let abrir = (id, from) => show(id, from), irSala = () => {}, sairSala = () => {}; // na cidade, antes volta ao escritório
const thumbs = [0, 1, 2].map((n) => canvasTexture(300, 400, (g, w, h) => drawLayout(g, w, h, n)).userData.canvas);

function paintStatus() {
  if (OPERA) return;
  // a legenda segue a IA aberta no cartão; na Criação, o Nix; no resto, a sprint
  const espaco = SETORES.find((x) => x.id === vista)?.espaco, faz = open === 'rui' ? null : sprint?.atividade[open], nome = PONTOS[open]?.titulo, geral = { s: 'sprint', text: open === 'rui' ? fluxo?.legenda || 'Rui confere os prazos' : (espaco && idas?.legenda) || (vista !== 's-dev' && fluxo?.legenda) || (sprint?.legenda ?? 'Abrindo o escritório') };
  const desta = faz ? { s: 'sprint', text: `${nome} ${faz}` } : situacao[open] ?? (open === 'rui' ? geral : vista === 's-criacao' ? situacao.ia : SETORES.find((x) => x.id === vista && !x.sprint && x.ias.length)?.ias.map((i) => situacao[i])[0] ?? geral), cor = STATUS[desta.s] ?? '#fbf4e6';
  ui.agora.style.setProperty('--luz', cor); $('span', ui.agora).textContent = desta.text;
  const here = $('[data-agora]', ui.corpo);
  if (here) { here.textContent = desta.text; here.parentElement.style.setProperty('--luz', cor); }
  const g = $('#guia-agora'); g.style.setProperty('--luz', cor); $('span', g).textContent = guiado && modo !== 'cidade' ? desta.text : '';
  paintFluxo();
  const quadro = $('[data-sprint]', ui.corpo); if (quadro && sprint) paintSprint(quadro);
  for (const id in situacao) $(`[data-ponto=${id}]`)?.style.setProperty('--luz', STATUS[situacao[id].s]);
}

/** projetos ao vivo: no cartão geral, todos por etapa; no cartão de um setor, os que estão ali */
let fluxoPintado = '';
function paintFluxo() {
  const todos = $('[data-fluxo]', ui.corpo), aqui = $('[data-agora-setor]', ui.corpo); if (!fluxo || (!todos && !aqui)) return;
  const lugar = { 's-copa': 'copa', 's-reuniao': 'reuniao', 's-estudio': 'estudio' }[open], gente = lugar ? idas.em(lugar).map((id) => PONTOS[id].titulo) : [];
  const k = `${open}${fluxo.etapa}${gente}`; if (k === fluxoPintado && (todos ?? aqui).childElementCount) return; fluxoPintado = k;
  const item = (x) => `<button data-projeto="${x.i}" style="--cor:${x.cor}"><b>${x.nome}</b>${x.tipo}</button>`;
  if (todos) todos.innerHTML = ETAPAS.map((e, n) => `<h3>${n + 1}. ${e.nome}</h3><div class="atalhos projetos-vivos">${PROJETOS.map((x, i) => ({ ...x, i })).filter((x) => fluxo.etapa[x.i] === n).map(item).join('') || '<p>A caminho</p>'}</div>`).join('');
  if (aqui && lugar) { aqui.innerHTML = gente.length ? `<h3>Agora aqui</h3><p>${gente.join(' e ')}</p>` : ''; return; }
  if (aqui) { const l = fluxo.no(open); aqui.innerHTML = l.length ? `<h3>Agora aqui</h3><div class="atalhos projetos-vivos">${l.map(item).join('')}</div><p>${PONTOS[l[0].etapa.com].titulo} ${l[0].etapa.faz}.</p>` : ''; }
}

/** quadro da sprint no cartão do setor: os mesmos dados da parede */
let pintado = '';
function paintSprint(caixa) {
  const { sit } = sprint, k = `${sit.numero}${sit.indice}${sit.tarefas.map((t) => t.coluna)}`; if (k === pintado && caixa.childElementCount) return; pintado = k;
  const linhas = COLUNAS.map((nome, i) => [nome, sit.tarefas.filter((t) => t.coluna === i)]).filter(([, t]) => t.length), espera = sit.tarefas.filter((t) => t.coluna < 0).length;
  caixa.innerHTML = `<h3>Sprint ${sit.numero} ao vivo</h3><p class="fase">${sit.fase.nome}: ${sit.fase.texto.toLowerCase().replace('bia', 'Bia')}</p>${espera ? `<p>${espera} ${espera > 1 ? 'tarefas esperam' : 'tarefa espera'} a vez na lista da Bia.</p>` : ''}<dl>${linhas.map(([n, t]) => `<dt>${n}</dt><dd>${t.map((x) => x.titulo).join(', ')}</dd>`).join('')}</dl>`;
}

function fillProjects() {
  ui.corpo.querySelectorAll('[data-n]').forEach((li) => {
    const c = document.createElement('canvas'); c.width = 300; c.height = 400;
    c.getContext('2d').drawImage(thumbs[li.dataset.n], 0, 0); li.append(c, `Projeto ${+li.dataset.n + 1}`);
  });
}

/** Sem WebGL: todo o conteúdo da sala vira uma página de texto. */
function plainPage() {
  document.body.classList.add('sem3d'); ui.titulo.textContent = 'off.ice'; ui.cargo.hidden = true;
  ui.corpo.innerHTML = [...SETORES.map((x) => x.id), 'vivo', 'fluxo', 'quadro', 'projetos', 'contato']
    .map((id) => `<section><h2>${PONTOS[id].tipo ? PONTOS[id].rotulo : PONTOS[id].titulo}</h2>${PONTOS[id].html}</section>`).join('');
  ui.corpo.querySelectorAll('.agora, .atalhos, h3:has(+ .atalhos), [data-sprint], [data-agora-setor], [data-fluxo]').forEach((e) => e.remove());
  fillProjects(); ui.painel.hidden = false;
}

const modelados = new Set(); // quem já usa o boneco do Blender: o montador só mexe no corpo antigo
function show(id, from) {
  if (OPERA) return;
  const p = PONTOS[id]; fecharBoasVindas(); if (guiado) sairPasseio(true);
  if (!open) opener = from ?? document.activeElement;
  open = id; vista = setorDe(id); verVista();
  ui.titulo.textContent = p.titulo;
  ui.cargo.hidden = !p.cargo; ui.cargo.textContent = p.cargo ? `${p.cargo} · ${p.tipo === 'ia' ? 'IA' : 'Pessoa'}` : '';
  ui.painel.dataset.tipo = p.tipo ?? ''; ui.corpo.innerHTML = p.html; ui.painel.scrollTop = 0;
  fillProjects();
  if (import.meta.env.DEV && p.tipo === 'pessoa' && !modelados.has(id)) { const a = document.createElement('a'); a.href = `/montador.html?id=${id}`; a.textContent = 'Editar aparência'; a.className = 'editar'; ui.corpo.append(a); } // só no projeto local
  ui.painel.hidden = false; document.body.classList.add('aberto');
  paintStatus(); ui.titulo.focus({ preventScroll: true }); focusCamera(id);
}

/** no geral aparecem os setores; dentro de um setor, as pessoas, as IAs e os objetos dele */
function verVista() { ui.voltar.hidden = !vista; document.querySelectorAll('[data-ponto]').forEach((b) => { b.classList.toggle('longe', b.dataset.tipo === 'setor' ? !!vista : b.dataset.setor !== vista); }); }
function verTudo() { vista = null; if (open) hide(); else { verVista(); paintStatus(); focusCamera(null); } }

function hide() {
  if (!open) return;
  open = null; ui.painel.hidden = true; verVista(); document.body.classList.remove('aberto');
  if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
  opener = null; paintStatus(); focusCamera(vista);
}

$('#fechar').onclick = hide; ui.voltar.onclick = verTudo;
$('#servicos').onclick = (e) => abrir('servicos', e.currentTarget);
$('#ir-servicos').onclick = (e) => abrir('servicos', e.currentTarget);
$('#quero').onclick = (e) => abrir('contato', e.currentTarget);
ui.corpo.addEventListener('click', (e) => { if (e.target.closest('[data-sala]')) return irSala(); const b = e.target.closest('[data-abrir]'); if (b) return show(b.dataset.abrir); const x = e.target.closest('[data-projeto]'); if (x && fluxo) show(ETAPAS[fluxo.etapa[x.dataset.projeto]].setor); });
$('#andamento').onclick = (e) => show('fluxo', e.currentTarget);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('#boas-vindas').hidden) fecharBoasVindas(); else if (guiado) sairPasseio(); else if (open) hide(); else if (vista) verTudo(); else if (modo === 'cidade') irEscritorio(); else if (modo === 'sala') sairSala(); } });

// ---------- contato ----------
ui.corpo.addEventListener('input', (e) => { if (e.target.matches('[aria-invalid]')) e.target.removeAttribute('aria-invalid'); });
ui.corpo.addEventListener('submit', (e) => {
  const f = e.target.closest('form.contato'); if (!f) return; e.preventDefault();
  const v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, String(x).trim()])), erros = [];
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.retorno), fone = v.retorno.replace(/\D/g, '').length >= 10;
  if (!v.nome) erros.push(['nome', 'Diga como podemos te chamar.']);
  if (!email && !fone) erros.push(['retorno', v.retorno ? 'Confira o WhatsApp (com DDD) ou o e-mail.' : 'Deixe um WhatsApp ou e-mail para a resposta.']);
  f.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
  $('.erro', f).textContent = erros.map(([, t]) => t).join(' ');
  if (erros.length) { erros.forEach(([n]) => f.elements[n].setAttribute('aria-invalid', 'true')); f.elements[erros[0][0]].focus(); return; }
  const recado = `Olá! Sou ${v.nome}${v.empresa ? `, da ${v.empresa}` : ''}. Tenho interesse em ${v.interesse}.${v.mensagem ? ` ${v.mensagem}` : ''} Meu contato: ${v.retorno}`;
  const ok = $('.enviado', ui.corpo), nome = v.nome.split(' ')[0], esc = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  if (CONTATO.whatsapp) {
    const url = `https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent(recado)}`; window.open(url, '_blank', 'noopener');
    ok.innerHTML = `<p><b>Obrigado, ${esc(nome)}.</b></p><p>Abrimos o WhatsApp com o seu recado. É só tocar em enviar.</p><p><a href="${url}" target="_blank" rel="noopener">Abrir o WhatsApp de novo</a></p>`;
  } else if (CONTATO.email) {
    const url = `mailto:${CONTATO.email}?subject=${encodeURIComponent(`Contato pelo site: ${v.interesse}`)}&body=${encodeURIComponent(recado)}`; location.href = url;
    ok.innerHTML = `<p><b>Obrigado, ${esc(nome)}.</b></p><p>Abrimos o seu e-mail com o recado pronto. É só enviar.</p><p><a href="${url}">Abrir o e-mail de novo</a></p>`;
  } else {
    ok.innerHTML = `<p><b>Recado pronto, ${esc(nome)}.</b></p><p>Esta é uma demonstração e o envio ainda não está ligado, então nada foi enviado.</p>`;
  }
  f.hidden = true; ok.hidden = false; ok.focus();
});

start().catch((err) => {
  console.warn('3D indisponível:', err);
  if (OPERA) return import('./operacao/tela.js').then(({ criarTela }) => { if ($('#operacao')) return; const raiz = Object.assign(document.createElement('aside'), { id: 'operacao' }); document.body.append(raiz); criarTela({ raiz, aoReceber() {}, aoEscolher() {} }); }); // sem 3D, a operação continua
  plainPage();
});

async function start() {
  const modelo = (nome) => load(`${import.meta.env.BASE_URL}pessoas/${nome}.bin?v=${import.meta.env.DEV ? Date.now() : __PESSOAS__}`), bonecos = import('./boneco.js').catch(() => null), moveisProntos = carregarMoveis(); moveisProntos.catch(() => {});
  // baixa enquanto a sala é montada: a versão leve de cada pessoa ou, se ela falhar, o corpo antigo, esculpido por código
  const prontas = Promise.all(EQUIPE.map(async (p) => { try { return { cena: await (await bonecos).carregarLeve(p.id === 'pessoa' ? 'lia' : p.id) }; } catch (e) { console.warn(`modelo de ${p.nome}:`, e); return { fita: await modelo(p.id) }; } }));
  const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(OPERA ? '#2b2e30' : C.fundo);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42; pm.dispose();

  // luz principal quente, sol pela janela e preenchimento frio
  const key = new THREE.DirectionalLight('#ffe2b8', 2.1); key.position.set(5.1, 9.5, 8); key.target.position.set(1.6, 0, 1.35);
  const sun = new THREE.DirectionalLight('#ffd08a', 2.6); sun.position.set(-9, 6.2, 0.6); sun.target.position.set(0, 0, -0.4);
  for (const [l, size, ext] of [[key, narrow() ? 2048 : 3072, 16], [sun, 1024, 6.5]]) {
    l.castShadow = true; l.shadow.mapSize.set(size, size);
    Object.assign(l.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.5, far: 60 });
    l.shadow.bias = -0.0004; l.shadow.normalBias = 0.025; l.shadow.radius = 3;
    scene.add(l, l.target);
  }
  key.shadow.autoUpdate = sun.shadow.autoUpdate = false; // atualizadas em quadros alternados, no laço
  scene.add(new THREE.HemisphereLight('#dceaf0', '#8a5a38', 0.55));
  const lamp = new THREE.PointLight('#ffc46b', 1.6, 2.4, 1.6); lamp.position.set(-2.6, 1.25, 0.3); scene.add(lamp);

  await moveisProntos; const room = createRoom(EQUIPE); scene.add(room.root);
  const fitas = await prontas, B = await bonecos, distancia = B?.createDistancia({ limite: narrow() ? 3 : 6, aoTrocar: () => { dirty = true; } }), equipe = EQUIPE.map((look, i) => { const { cena, fita } = fitas[i]; let p; if (cena) { p = soGestos(() => createPerson(look)); p.leve = B.vestir(p, cena); modelados.add(look.id); } else { playTape(fita); p = createPerson(look); stopTape(); } scene.add(p.root); return p; }), person = equipe[0];
  const robot = createRobot(); scene.add(robot.root);
  if (OPERA) { robot.root.removeFromParent(); const { criarCena } = await import('./operacao/cena.js'); opera = criarCena({ scene, equipe, room, etiquetas: ui.pontos.parentElement.appendChild(Object.assign(document.createElement('nav'), { id: 'op-etiquetas', ariaLabel: 'Funcionários' })), aoClicar: (id) => opera.tela?.pessoa(id) }); }
  const deveres = OPERA ? [] : AIS.map((look) => { const r = createRobot(look); scene.add(r.root); return createDuty(look, r, equipe.find((p) => p.look.id === look.dono), STATUS); });
  const robos = { ia: robot, ...Object.fromEntries(deveres.map((d) => [d.look.id, d.robot])) };
  if (!OPERA) sprint = createSprint({ equipe, quadro: room.kanban, tv: room.tv, onChange: paintStatus });
  document.fonts?.ready.then(() => { (opera ?? sprint).redesenhar(); dirty = true; });
  if (!OPERA) fluxo = createFluxo({ scene, equipe, sprint, onChange: paintStatus, pausa: () => idas?.fora('rui') });
  if (!OPERA) setTransito(equipe);
  if (!OPERA) idas = createIdas({ equipe, sprint, livre: (id) => !fluxo.gesto(id) && !(id === 'rui' && (fluxo.rui.rota.length || fluxo.legenda)) });
  // tela da sala de reunião: o logotipo, ou a videochamada quando há alguém
  const telaR = canvasTexture(512, 288, () => {}); if (!OPERA) room.telaReuniao.material.map = telaR; let chamada = null;
  const pintarReuniao = () => { const ligada = idas.em('reuniao').length > 0; if (ligada === chamada) return; chamada = ligada; const { ctx: g } = telaR.userData; g.fillStyle = ligada ? '#3b6a63' : '#1d2022'; g.fillRect(0, 0, 512, 288); g.textAlign = 'center';
    if (ligada) { g.fillStyle = '#c59468'; g.beginPath(); g.arc(256, 128, 52, 0, 7); g.fill(); g.fillStyle = '#2c140b'; g.beginPath(); g.arc(256, 112, 56, Math.PI, 0); g.fill(); g.fillStyle = '#4a78b8'; g.beginPath(); g.ellipse(256, 290, 110, 80, 0, Math.PI, 0); g.fill(); g.fillStyle = '#fbf4e6'; g.font = "500 22px 'Gabarito Variable', sans-serif"; g.fillText('Cliente fictício', 256, 34); }
    else { g.fillStyle = '#f1f2f4'; g.font = "700 64px 'Gabarito Variable', sans-serif"; g.fillText('off.ice', 256, 166); } telaR.needsUpdate = true; };
  const moveis = { ...Object.fromEntries(equipe.map((p) => [p.look.id, p.root])), ...Object.fromEntries(Object.entries(robos).map(([id, r]) => [id, r.root])) }; // quem anda pelo escritório
  const screens = createScreens(room.screen, room.tablet);
  const story = createStory({ scene, person, robot, onStatus: (s, text) => { situacao.ia = { s, text }; paintStatus(); }, onApprove: screens.approve });

  // ---------- câmera ----------
  const cam = new THREE.PerspectiveCamera(24, 1, 1, 320), ctl = new OrbitControls(cam, ui.canvas);
  // limites: a câmera nunca passa para trás das paredes
  Object.assign(ctl, { enableDamping: !calm, dampingFactor: 0.07, enablePan: false, minAzimuthAngle: 0.18, maxAzimuthAngle: 1.39, minPolarAngle: 0.7, maxPolarAngle: 1.42, rotateSpeed: 0.55, zoomSpeed: 0.6 });
  const HOME = { target: new THREE.Vector3(6.7, -0.7, 6.6), az: Math.PI / 4, polar: 1.02 }, shift = { x: 0, y: 0 };
  const K = Math.tan(THREE.MathUtils.degToRad(12));
  /** distância para caber meia largura/altura na área livre, descontando o painel */
  const distFor = (halfW, halfH) => {
    const lado = open || guiado || OPERA, freeW = lado && !narrow() ? innerWidth - PAINEL : innerWidth, freeH = innerHeight * (lado && narrow() ? 0.5 : 1);
    return Math.max((halfH / K) * (innerHeight / freeH), (halfW / K) * (innerHeight / freeW));
  };
  const homeDist = () => (narrow() ? distFor(13.6, 9.4) : distFor(14.8, 11.2)); // inclui o andar em obra embaixo
  const at = (t, d, az, pl) => new THREE.Vector3().setFromSphericalCoords(d, pl, az).add(t);
  const offset = () => { cam.setViewOffset(innerWidth, innerHeight, shift.x, shift.y, innerWidth, innerHeight); dirty = true; };
  let flight = null, dirty = true;

  /** a sombra cobre só o que a câmera enquadra: de perto, fica mais nítida */
  function iluminar(alvo, d) {
    const ext = Math.min(16, Math.max(5.5, d * 0.36)), c = key.shadow.camera; key.target.position.set(alvo.x, 0, alvo.z); key.position.set(alvo.x + 5.5, 14, alvo.z + 10); key.target.updateMatrixWorld();
    Object.assign(c, { left: -ext, right: ext, top: ext, bottom: -ext }); c.updateProjectionMatrix(); key.shadow.needsUpdate = true;
  }
  function fly(target, dist, az, polar, dur, delay = 0) {
    flight?.kill();
    const s = new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target));
    const st = { d: s.radius, az: s.theta, pl: s.phi, x: ctl.target.x, y: ctl.target.y, z: ctl.target.z };
    const to = { d: dist, az, pl: polar, x: target.x, y: target.y, z: target.z };
    const panel = !open && !guiado && !OPERA ? { x: 0, y: 0 } : narrow() ? { x: 0, y: innerHeight * 0.25 } : { x: open || OPERA ? PAINEL / 2 : -PAINEL / 2, y: 0 }; // o cartão do passeio fica à esquerda
    iluminar(target, Math.max(dist, st.d)); ctl.enabled = false; ctl.minDistance = 0; ctl.maxDistance = Infinity;
    const apply = () => { ctl.target.set(st.x, st.y, st.z); cam.position.copy(at(ctl.target, st.d, st.az, st.pl)); cam.lookAt(ctl.target); offset(); };
    const done = () => { ctl.enabled = true; ctl.minDistance = Math.min(dist * 0.55, 8); ctl.maxDistance = dist * 1.25; ctl.update(); iluminar(target, dist); dirty = true; };
    if (!dur) { Object.assign(st, to); Object.assign(shift, panel); apply(); done(); return; }
    flight = gsap.timeline({ delay, onUpdate: apply, onComplete: done })
      .to(st, { ...to, duration: dur, ease: 'power3.inOut' }, 0)
      .to(shift, { ...panel, duration: dur, ease: 'power3.inOut' }, 0);
  }

  /** ponto que a câmera olha em quem se move */
  const foco = (id, v = new THREE.Vector3()) => { const o = moveis[id]; v.copy(o.position); if (robos[id]) return v; v.y = equipe.find((p) => p.root === o).sentado ? 0.98 : 1.15; if (v.y < 1) { v.x += Math.sin(o.rotation.y) * 0.3; v.z += Math.cos(o.rotation.y) * 0.3; } return v; };
  focusCamera = (id, dur = calm ? 0 : 1.3) => {
    const alvo = id && PONTOS[id], f = alvo?.foco;
    if (alvo?.area) { // setor inteiro, com folga para quem está em pé
      const [x0, x1, z0, z1] = alvo.area, m = (x1 - x0 + z1 - z0) / Math.SQRT2; return fly(new THREE.Vector3((x0 + x1) / 2, 0.75, (z0 + z1) / 2), distFor(m / 2 + 0.5, m * 0.262 + 1.5), HOME.az, HOME.polar, dur);
    }
    if (moveis[id]) { const t = foco(id); return fly(t, distFor(alvo.raio, alvo.raio), HOME.az + (alvo.tipo === 'pessoa' ? (Math.abs(moveis[id].rotation.y) > 0.8 ? -0.12 : 0.12) : 0), 1.12, dur); }
    if (!f) return fly(HOME.target, homeDist(), HOME.az, HOME.polar, dur);
    fly(new THREE.Vector3(...f.alvo), distFor(f.raio, f.raio), HOME.az + f.giro, f.polar ?? 1.12, dur);
  };

  // ---------- pontos clicáveis ----------
  const zones = [], pins = [], hit = new THREE.MeshBasicMaterial({ visible: false });
  for (const [id, p] of Object.entries(PONTOS)) {
    if (p.semPonto || OPERA) continue;
    const b = document.createElement('button');
    b.className = 'ponto'; b.dataset.ponto = id; b.dataset.tipo = p.tipo ?? ''; b.dataset.setor = setorDe(id) ?? '';
    b.innerHTML = '<i></i><span></span>'; b.setAttribute('aria-label', p.rotulo);
    const [nome, ...resto] = (narrow() && p.curto ? p.curto : p.rotulo).split(','); $('span', b).append(nome);
    if (resto.length) { const r = document.createElement('small'); r.textContent = `,${resto}`; $('span', b).append(r); } // no celular aparece só o nome
    b.onclick = () => show(id, b); ui.pontos.append(b);
    const [x0, x1, z0, z1] = p.area ?? [], pes = moveis[id] && !robos[id];
    const s = SETORES.find((x) => x.id === id); if (s) { b.style.setProperty('--cor', s.cor); b.classList.toggle('espaco', !!s.espaco && !s.destaque); }
    pins.push({ b, at: p.area ? new THREE.Vector3(...(s?.placa ? [s.placa[0], 3.35, s.placa[1]] : [(x0 + x1) / 2, 1.5, (z0 + z1) / 2])) : p.ancora && new THREE.Vector3(...p.ancora), movel: moveis[id], alto: pes ? equipe.find((q) => q.look.id === id) : null });
    const [x, y, z, w, h, d] = p.area ? [(x0 + x1) / 2, 0.6, (z0 + z1) / 2, x1 - x0, 1.2, z1 - z0] : p.zona ?? (pes ? [0, 0.9, 0.15, 0.95, 1.8, 1.1] : [0, 0, 0, 0.9, 1.2, 0.9]);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hit); m.position.set(x, y, z); m.userData.id = id;
    m.userData.setor = p.area ? null : setorDe(id); (moveis[id] ?? scene).add(m); zones.push(m);
  }
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2();
  let down = null;
  const pick = (e) => {
    pt.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(pt, cam);
    // no geral escolhe-se um setor; dentro dele, quem e o que está lá
    return ray.intersectObjects(zones.filter((z) => (vista ? z.userData.setor === vista : !z.userData.setor && z.userData.id.startsWith('s-'))))[0]?.object.userData.id;
  };
  ui.canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  ui.canvas.addEventListener('pointerup', (e) => {
    if (modo === 'sala') { down = null; return; }
    if (modo === 'cidade') { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { pt.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(pt, cidade.cam); if (ray.intersectObject(cidade.alvo).length) irEscritorio(); } down = null; return; }
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { const id = pick(e); if (id) show(id, $(`[data-ponto=${id}]`)); }
    down = null;
  });
  ui.canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || modo === 'sala') return;
    if (modo === 'cidade') { pt.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2); ray.setFromCamera(pt, cidade.cam); ui.canvas.style.cursor = ray.intersectObject(cidade.alvo).length ? 'pointer' : ''; return; }
    const id = pick(e); ui.canvas.style.cursor = id ? 'pointer' : '';
    pins.forEach(({ b }) => b.classList.toggle('aceso', b.dataset.ponto === id));
  });
  ui.alternar.onclick = () => { ui.alternar.textContent = document.body.classList.toggle('sem-pontos') ? 'Mostrar pontos' : 'Ocultar pontos'; };

  const tmp = new THREE.Vector3(), placas = [];
  /** rótulos de setor que se encostariam viram só um ponto colorido; a prioridade é de quem vem antes na lista */
  function desencostar(lista = placas) {
    const livres = [];
    for (const { b, x, y } of lista) {
      if (b.classList.contains('longe') || b.classList.contains('fora')) continue; const s = $('span', b), w = (b.w ??= s.offsetWidth) + 8, h = (b.h ??= s.offsetHeight) + 6, r = [x - w / 2, y - 16 - h, x + w / 2, y - 16];
      const bate = r[0] < 4 || r[2] > innerWidth - 4 || livres.some((o) => r[0] < o[2] && o[0] < r[2] && r[1] < o[3] && o[1] < r[3]); b.classList.toggle('mudo', bate); if (!bate) livres.push(r);
    }
  }
  addEventListener('resize', () => placas.forEach((p) => { delete p.b.w; delete p.b.h; }));
  function placePins() {
    for (const { b, at: anchor, movel, alto } of pins) {
      if (b.classList.contains('longe')) continue;
      if (anchor) tmp.copy(anchor); else { tmp.copy(movel.position); tmp.y += alto ? 2.05 - alto.postura * 0.37 : 0.78; }
      tmp.project(cam);
      b.classList.toggle('curto', !!alto && alto.postura < 0.5); // em pé, na reunião, basta o nome
      const x = (tmp.x * 0.5 + 0.5) * innerWidth, y = (0.5 - tmp.y * 0.5) * innerHeight;
      b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; if (b.dataset.tipo === 'setor') { const q = placas.find((p) => p.b === b) ?? (placas.push({ b }), placas.at(-1)); q.x = x; q.y = y; }
      b.classList.toggle('beira', x > innerWidth - 130); b.classList.toggle('beira-esq', x < 100);
      b.classList.toggle('fora', x < 8 || y < 8 || x > innerWidth - 8 || y > innerHeight - 8);
    }
    if (!vista) desencostar(); opera?.etiquetar(cam, innerWidth, innerHeight, innerWidth - (narrow() ? 0 : PAINEL));
  }

  // ---------- laço ----------
  let paused = calm, time = 2, quadro = 0, passo = 0, nitidez = narrow() ? 1.75 : 2, lento = 0;
  function setPaused(p) {
    paused = p; ui.pausa.textContent = p ? 'Retomar' : 'Pausar';
    if (!p && !story.timeline && !OPERA) story.start();
    story.pause(p); dirty = true;
  }
  ui.pausa.onclick = () => setPaused(!paused);
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, nitidez)); key.shadow.needsUpdate = sun.shadow.needsUpdate = true; renderer.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); if (cidade) { cidade.cam.aspect = cam.aspect; cidade.cam.updateProjectionMatrix(); }
    if (modo === 'sala') return sala.medir(innerWidth, innerHeight);
    if (modo === 'cidade') { flight?.kill(); return mirarCidade(cidade.vista.alvo, cidade.longe(), cidade.vista.az, cidade.vista.polar, 0); }
    focusCamera(open, 0);
  }
  ctl.addEventListener('change', () => { dirty = true; });
  /** gesto do momento, percorrendo a rotina em laço */
  const gesto = (rotina, t) => { let r = t % rotina.reduce((s, [, d]) => s + d, 0); for (const [m, d] of rotina) { if (r < d) return m; r -= d; } };
  function step(dt) {
    if (OPERA) { time += dt; opera.update(dt, time); room.cat.scale.y = 1 + Math.sin(time * 1.4) * 0.025; return; }
    time += dt; story.update(dt);
    sprint.update(dt); fluxo.update(dt); idas.update(dt); pintarReuniao(); passo++; equipe.forEach((p, i) => {
      if (!p.root.visible) { p.assentar(dt); p.espera = Math.min(0.3, (p.espera ?? 0) + dt); return; } // fora da tela: anda, mas não gesticula // quem anda e a Lia, a cada passo; os outros se revezam
      const saiu = idas.gesto(p.look.id), visitado = saiu ?? fluxo.gesto(p.look.id); if (visitado && p !== person) p.mode = visitado; else if (p.look.rotina) p.olhar = null;
      if ((!p.look.rotina || !p.sentado) && (p === person || p.velocidade || p.postura < 0.98)) return p.update(time + i * 5.3, dt);
      p.espera = (p.espera ?? 0) + dt; if ((passo + i) % (p.miniatura ? 4 : 2)) return;
      const chamado = deveres.find((d) => d.look.dono === p.look.id)?.gesto; if (visitado) p.mode = visitado; else if (chamado) p.mode = chamado; else if (p.look.rotina) p.mode = gesto(p.look.rotina, time + i * 3.7);
      p.update(time + i * 5.3, p.espera); p.espera = 0;
    });
    robot.update(time, dt); screens.update(time);
    for (const d of deveres) { d.update(time, dt); const s = situacao[d.look.id]; if (s?.text !== d.texto || s.s !== d.robot.status) { situacao[d.look.id] = { s: d.robot.status, text: d.texto }; paintStatus(); } }
    room.cat.scale.y = 1 + Math.sin(time * 1.4) * 0.025;
  }
  const campo = new THREE.Frustum(), proj = new THREE.Matrix4(), esfera = new THREE.Sphere();
  /** esconde quem está fora do quadro e alivia quem aparece pequeno */
  function economizar() {
    campo.setFromProjectionMatrix(proj.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const dentro = (o, r) => { esfera.center.copy(o.position).setY(0.9); esfera.radius = r; return campo.intersectsSphere(esfera); };
    for (const p of equipe) { p.root.visible = !p.ausente && dentro(p.root, 2.2); if (!p.root.visible) continue; const h = (1.4 * innerHeight * cam.zoom) / (2 * K * cam.position.distanceTo(p.root.position)); p.afastar(h); if (p.leve) distancia.ver(p, h); }
    for (const id in robos) robos[id].root.visible = dentro(robos[id].root, 1.9);
    const deUmaPessoa = !!moveis[open] || !!opera?.seguindo; for (const g of room.simbolos) g.visible = !deUmaPessoa; // para não passar na frente do rosto
  }
  // ---------- cidade: a visão macro, ao se afastar do escritório ----------
  let cidade = null, cctl = null, indo = false, empurrao = 0;
  const veu = $('#veu'), botaoCidade = $('#ir-cidade'), marcos = [];
  function fazerCidade() {
    if (cidade) return cidade;
    cidade = createCidade({ environment: scene.environment }); cidade.cam.aspect = innerWidth / innerHeight; cidade.cam.updateProjectionMatrix();
    cctl = new OrbitControls(cidade.cam, ui.canvas); Object.assign(cctl, { enabled: false, enableDamping: !calm, dampingFactor: 0.07, enablePan: false, minAzimuthAngle: -0.15, maxAzimuthAngle: 1.72, minPolarAngle: 0.55, maxPolarAngle: 1.25, rotateSpeed: 0.5, zoomSpeed: 0.6 });
    for (const m of cidade.marcos) {
      const b = document.createElement('button'); b.className = `ponto marco${m.id === 'sede' ? ' sede' : ''}`; b.dataset.tipo = 'setor'; b.innerHTML = '<i></i><span></span>';
      b.style.setProperty('--cor', m.i != null ? PROJETOS[m.i].cor : C.mostarda); $('#marcos').append(b); marcos.push({ ...m, b });
      b.onclick = () => irEscritorio(m.id === 'sede' ? null : m.id === 's-igaming' ? () => show('s-igaming') : () => show(ETAPAS[fluxo.etapa[m.i]].setor));
    }
    return cidade;
  }
  let marcado = '';
  function placeMarcos() {
    const k = `${fluxo.etapa}`; if (k !== marcado) { if (marcado) fluxo.etapa.forEach((e, i) => { if (`${e}` !== marcado.split(',')[i]) cidade.entregar(i); }); marcado = k; marcos.forEach(({ b }) => { delete b.w; delete b.h; }); for (const m of marcos) { const sub = m.i != null ? ETAPAS[fluxo.etapa[m.i]].nome : m.sub, s = $('span', m.b); s.textContent = m.nome; const sm = document.createElement('small'); sm.textContent = ` · ${sub}`; s.append(sm); m.b.setAttribute('aria-label', `${m.nome}, ${sub}`); } }
    for (const { b, at: a } of marcos) { tmp.copy(a).project(cidade.cam); const x = (tmp.x * 0.5 + 0.5) * innerWidth, y = (0.5 - tmp.y * 0.5) * innerHeight; b.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; b.classList.toggle('fora', x < 8 || y < 8 || x > innerWidth - 8 || y > innerHeight - 8); }
    desencostar(marcos.map((m) => { const [, x, y] = m.b.style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px/) ?? []; return { b: m.b, x: +x, y: +y }; }));
  }
  let voo = null;
  function mirarCidade(alvo, d, az, polar, dur, fim) {
    const c = cidade.cam, sph = new THREE.Spherical().setFromVector3(c.position.clone().sub(cctl.target)), st = { d: sph.radius, az: sph.theta, pl: sph.phi, x: cctl.target.x, y: cctl.target.y, z: cctl.target.z };
    const apply = () => { cctl.target.set(st.x, st.y, st.z); c.position.copy(at(cctl.target, st.d, st.az, st.pl)); c.lookAt(cctl.target); };
    const pronto = () => { const l = cidade.longe(); cctl.minDistance = l * 0.3; cctl.maxDistance = l * 1.15; cctl.enabled = true; cctl.update(); fim?.(); };
    voo?.kill(); cctl.enabled = false; cctl.minDistance = 0; cctl.maxDistance = Infinity;
    if (!dur) { Object.assign(st, { d, az, pl: polar, x: alvo.x, y: alvo.y, z: alvo.z }); apply(); return pronto(); }
    voo = gsap.to(st, { d, az, pl: polar, x: alvo.x, y: alvo.y, z: alvo.z, duration: dur, ease: 'power3.inOut', onUpdate: apply, onComplete: pronto });
  }
  function irCidade(doPasseio) {
    if (modo === 'cidade' || indo) return; indo = true; if (open) hide(); if (!doPasseio) { fecharBoasVindas(); if (guiado) sairPasseio(true); } vista = null; verVista();
    const troca = () => {
      fazerCidade(); flight?.kill(); ctl.enabled = false; modo = 'cidade'; document.body.classList.add('na-cidade'); botaoCidade.textContent = 'Entrar no escritório'; marcado = '';
      cctl.target.set(-3, 9, -3); cidade.cam.position.copy(at(cctl.target, 42, Math.PI / 4, 1.12)); // começa em cima do prédio e se afasta
      mirarCidade(cidade.vista.alvo, cidade.longe(), cidade.vista.az, cidade.vista.polar, calm ? 0 : 2.6);
      gsap.to(veu, { opacity: 0, duration: calm ? 0 : 0.5 }); indo = false; paintStatus();
    };
    if (calm) return troca();
    fly(HOME.target, homeDist() * 2.4, HOME.az, 0.6, 1.1); gsap.to(veu, { opacity: 1, duration: 0.35, delay: 0.6, onComplete: troca });
  }
  irEscritorio = (depois) => {
    if (modo !== 'cidade' || indo) return; indo = true;
    const troca = () => {
      voo?.kill(); cctl.enabled = false; modo = 'escritorio'; document.body.classList.remove('na-cidade'); botaoCidade.textContent = 'Ver a cidade';
      ctl.target.copy(HOME.target); cam.position.copy(at(HOME.target, homeDist() * 2.4, HOME.az, 0.6)); cam.lookAt(ctl.target); offset(); iluminar(HOME.target, homeDist()); sun.shadow.needsUpdate = true; dirty = true;
      if (depois) depois(); else fly(HOME.target, homeDist(), HOME.az, HOME.polar, calm ? 0 : 1.6);
      gsap.to(veu, { opacity: 0, duration: calm ? 0 : 0.5 }); indo = false; paintStatus();
    };
    if (calm) return troca();
    const s = new THREE.Spherical().setFromVector3(cidade.cam.position.clone().sub(cctl.target));
    mirarCidade(new THREE.Vector3(-3, 9, -3), 34, s.theta, 1.0, 1.0); gsap.to(veu, { opacity: 1, duration: 0.35, delay: 0.6, onComplete: troca });
  };
  botaoCidade.onclick = () => { if (guiado) sairPasseio(true); modo === 'cidade' ? irEscritorio() : irCidade(); };
  abrir = (id, from) => (modo === 'cidade' ? irEscritorio(() => show(id, from)) : show(id, from));

  // ---------- abertura e passeio guiado ----------
  const bv = $('#boas-vindas'), guia = $('#guia'), botoesGuia = $('#guia-botoes');
  fecharBoasVindas = () => { if (bv.hidden) return; bv.hidden = true; document.body.classList.remove('boas-vindas'); try { sessionStorage.setItem('offVisto', '1'); } catch {} };
  let parada = -1;
  const botao = (texto, fn, forte) => { const b = document.createElement('button'); b.textContent = texto; if (forte) b.className = 'forte'; b.onclick = fn; return b; };
  function irParada(n) {
    if (indo || n < 0 || n >= PASSEIO.length) return;
    const p = PASSEIO[n], antes = PASSEIO[parada]; parada = n; fecharBoasVindas(); if (open) hide();
    guiado = true; document.body.classList.add('guiado'); guia.hidden = false;
    $('#guia-passo').textContent = `Passeio · ${n + 1} de ${PASSEIO.length}`; $('#guia-titulo').textContent = p.titulo; $('#guia-texto').textContent = p.texto;
    botoesGuia.replaceChildren(...(p.fim
      ? [botao('Falar com a agência', () => { sairPasseio(true); abrir('contato'); }, true), botao('Conhecer o Escritório Vivo', () => { sairPasseio(true); abrir('vivo'); }), botao('Explorar sozinho', () => sairPasseio(true))]
      : [botao('Voltar', () => irParada(parada - 1)), botao(n === PASSEIO.length - 2 ? 'Último passo' : 'Próximo', () => irParada(parada + 1), true)]));
    if (!n) botoesGuia.firstChild.disabled = true;
    if (p.cidade) { if (modo !== 'cidade') irCidade(true); }
    else { const ir = () => { vista = p.id; verVista(); focusCamera(p.id); paintStatus(); }; if (modo === 'cidade') irEscritorio(ir); else ir(); }
    if (!antes?.cidade || !p.cidade) paintStatus();
    $('#guia-titulo').focus({ preventScroll: true });
  }
  sairPasseio = (ficar) => {
    if (!guiado) return; guiado = false; parada = -1; guia.hidden = true; document.body.classList.remove('guiado');
    if (modo === 'escritorio' && !ficar) { vista = null; verVista(); focusCamera(null); } paintStatus();
  };
  $('#guia-sair').onclick = () => sairPasseio();
  $('#ir-passeio').onclick = () => irParada(0);
  $('#bv-passeio').onclick = () => irParada(0);
  $('#bv-explorar').onclick = () => { fecharBoasVindas(); botaoCidade.focus({ preventScroll: true }); };
  ui.canvas.addEventListener('pointerdown', () => fecharBoasVindas());
  // afastar além do limite, no escritório inteiro, leva para a cidade; aproximar no limite, de volta
  ui.canvas.addEventListener('wheel', (e) => {
    if (indo || OPERA) return;
    const longe = modo === 'escritorio' && !vista && !open && !flight?.isActive() && e.deltaY > 0 && cam.position.distanceTo(ctl.target) >= ctl.maxDistance * 0.97;
    const perto = modo === 'cidade' && !voo?.isActive() && e.deltaY < 0 && cidade.cam.position.distanceTo(cctl.target) <= cctl.minDistance * 1.03;
    if (!longe && !perto) { empurrao = 0; return; }
    if (++empurrao > 2) { empurrao = 0; longe ? irCidade() : irEscritorio(); }
  }, { passive: true });

  // ---------- sala de reunião: primeira pessoa ----------
  let sala = null, montando = null, visitante = '', slide = -1, lugares = []; const conversa = $('#conversa'), cracha = $('#cracha'), dica = $('#dica-sala'), veuTexto = $('#veu span');
  const trocarNome = (t) => (visitante ? t.replaceAll('{nome}', visitante) : t.replaceAll(', {nome}', '').replaceAll('{nome}', 'você'));
  const montarSala = () => (montando ??= import('./sala.js').then((m) => m.createSala({ renderer, base: import.meta.env.BASE_URL, calmo: calm, leve: narrow(), criar: (l) => soGestos(() => createPerson(l)), look: person.look })).then((x) => { sala = x; sala.medir(innerWidth, innerHeight); return x; }).catch((e) => { montando = null; throw e; }));
  const veuPara = (v, dur = 0.4) => new Promise((ok) => gsap.to(veu, { opacity: v, duration: calm ? 0 : dur, onComplete: ok }));
  irSala = async () => {
    if (modo === 'sala' || indo) return; indo = true; fecharBoasVindas(); if (guiado) sairPasseio(true); if (open) hide(); vista = null; verVista();
    if (modo === 'escritorio' && !calm) { const [x0, x1, z0, z1] = PONTOS['s-reuniao'].area; fly(new THREE.Vector3((x0 + x1) / 2, 1.0, (z0 + z1) / 2), 7, HOME.az, 1.15, 1.1); }
    const avisar = setTimeout(() => { veuTexto.textContent = 'Preparando a sala'; }, 900); await new Promise((ok) => setTimeout(ok, calm ? 0 : 550)); await veuPara(1);
    try { await montarSala(); } catch (e) { console.warn('sala:', e); clearTimeout(avisar); veuTexto.textContent = ''; indo = false; vista = null; verVista(); focusCamera(null, 0); veuPara(0); return; }
    clearTimeout(avisar); veuTexto.textContent = ''; flight?.kill(); voo?.kill(); ctl.enabled = false; if (cctl) cctl.enabled = false; modo = 'sala'; document.body.classList.remove('na-cidade'); document.body.classList.add('na-sala'); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
    sala.medir(innerWidth, innerHeight); sala.por('porta'); sala.estado.dentro = false; await sala.abrirPorta(false, 0); if (!sala.pronta) { sala.pronta = true; sala.refletir(); }
    sala.pintarTV({ sobre: 'Sala 1', titulo: 'off.ice', texto: 'Sua reunião começa em instantes.' }, 0, 0); cracha.hidden = false; $('#sair-sala').hidden = false; indo = false; await veuPara(0, 0.7); if (!narrow()) $('#cracha-nome').focus({ preventScroll: true });
  };
  const botoesFala = (...bs) => $('#conversa-botoes').replaceChildren(...bs);
  function dizer(texto, passo, ...bs) { conversa.hidden = false; $('#conversa-fala').textContent = trocarNome(texto); $('#conversa-passo').textContent = passo; botoesFala(...bs); if (!paused) { sala.pessoa.mode = 'falar'; clearTimeout(dizer.t); dizer.t = setTimeout(() => { if (sala) sala.pessoa.mode = 'ouvir'; }, 900 + texto.length * 48); } }
  function mostrarSlide(n) {
    const S = REUNIAO.slides; if (n < 0 || n >= S.length) return; slide = n; const q = S[n]; sala.pintarTV({ ...q, titulo: trocarNome(q.titulo) }, n, S.length); if (sala.estado.lugar === 'entrada') sala.andar('assento');
    const voltar = botao('Voltar', () => mostrarSlide(n - 1)); voltar.disabled = !n;
    dizer(q.fala, `${n + 1} de ${S.length}`, voltar, ...(q.fim ? [botao('Falar com a agência', () => sairSala('contato'), true), botao('Rever', () => mostrarSlide(0))] : [botao('Continuar', () => mostrarSlide(n + 1), true)]));
  }
  $('#cracha-form').onsubmit = (e) => {
    e.preventDefault(); if (!sala || sala.estado.andando) return; visitante = $('#cracha-nome').value.trim().split(/\s+/)[0]?.slice(0, 20) ?? ''; $('#cracha-nome').blur(); cracha.hidden = true; slide = -1;
    sala.abrirPorta(true); setTimeout(() => { if (modo !== 'sala') return; sala.estado.dentro = true; sala.andar('entrada', { aoChegar() { if (modo !== 'sala') return; sala.abrirPorta(false, 1.8); montarLugares(); dica.hidden = false; setTimeout(() => { dica.hidden = true; }, 7000); dizer(REUNIAO.chegada, '', botao('Sentar e começar', () => mostrarSlide(0), true)); } }); }, calm ? 0 : 750);
  };
  function montarLugares() { $('#lugares').replaceChildren(); lugares = sala.pontos().map((q) => { const b = document.createElement('button'); b.className = 'lugar'; b.innerHTML = '<i></i><span></span>'; $('span', b).textContent = q.nome; b.onclick = () => { $('#lugares').replaceChildren(); lugares = []; dica.hidden = true; sala.andar(q.id, { aoChegar: montarLugares }); }; $('#lugares').append(b); return { ...q, b }; }); }
  function placeLugares() {
    if (sala.estado.andando && lugares.length) { $('#lugares').replaceChildren(); lugares = []; } if (!sala.estado.andando && sala.estado.dentro && !lugares.length) montarLugares();
    for (const { b, at: a } of lugares) { tmp.copy(a).project(sala.cam); const fora = tmp.z > 1 || Math.abs(tmp.x) > 0.96 || Math.abs(tmp.y) > 0.94 || (!conversa.hidden && (0.5 - tmp.y * 0.5) * innerHeight > conversa.offsetTop - 24 && Math.abs(tmp.x) * innerWidth < conversa.offsetWidth + 60); b.classList.toggle('fora', fora); if (!fora) b.style.transform = `translate(${((tmp.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((0.5 - tmp.y * 0.5) * innerHeight).toFixed(1)}px)`; }
  }
  sairSala = async (depois) => {
    if (modo !== 'sala' || indo) return; indo = true; await veuPara(1, 0.35); clearTimeout(dizer.t); conversa.hidden = cracha.hidden = dica.hidden = $('#sair-sala').hidden = true; $('#lugares').replaceChildren(); lugares = [];
    modo = 'escritorio'; document.body.classList.remove('na-sala'); botaoCidade.textContent = 'Ver a cidade'; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1; vista = null; verVista(); paintStatus(); key.shadow.needsUpdate = sun.shadow.needsUpdate = true; dirty = true; resize();
    indo = false; veuPara(0, 0.5); if (depois) { show(depois); const c = $('form.contato [name=nome]', ui.corpo); if (c && visitante) c.value = visitante; }
  };
  $('#sair-sala').onclick = () => sairSala(); $('#ir-sala').onclick = () => irSala();
  for (const [ev, f] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up']]) ui.canvas.addEventListener(ev, (e) => { if (modo !== 'sala') return; if (f === 'down') { ui.canvas.setPointerCapture(e.pointerId); dica.hidden = true; } sala.ponteiro[f](e); });
  addEventListener('keydown', (e) => { if (modo !== 'sala' || e.target.matches('input, textarea')) return; const d = { ArrowLeft: [0.035, 0], ArrowRight: [-0.035, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[e.key]; if (d) { e.preventDefault(); sala.girar(...d); } });

  /** a tela do diretor lê o banco; a cena recebe o mesmo retrato e segue quem você escolher */
  async function ligarOperacao() {
    const { criarTela } = await import('./operacao/tela.js'), raiz = Object.assign(document.createElement('aside'), { id: 'operacao', ariaLabel: 'Operação' }); document.body.append(raiz);
    const verPessoa = (id) => { ui.voltar.hidden = !id; document.body.classList.toggle('perto', !!id); opera.seguindo = id; if (!id) return focusCamera(null); const P = opera.foco(id); fly(new THREE.Vector3(P.x, 0.9, P.z), distFor(2.1, 1.9), HOME.az, 1.08, calm ? 0 : 1.2); };
    opera.tela = criarTela({ raiz, aoReceber: (e) => { opera.receber(e); if (paused) opera.update(0, time); dirty = true; }, aoEscolher: verPessoa });
    ui.voltar.onclick = () => { opera.tela.voltar(); verPessoa(null); }; addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.target.matches('input, textarea, select')) ui.voltar.click(); });
  }

  const timer = new THREE.Timer(); timer.connect(document);
  function frame(now) {
    timer.update(now); const real = timer.getDelta(), dt = Math.min(real, 0.05);
    // aparelho lento: baixa a resolução aos poucos, até 1
    lento = !paused && real > 0.028 && real < 0.5 ? lento + 1 : Math.max(0, lento - 2);
    if (lento > 50 && renderer.getPixelRatio() > 1) { lento = 0; nitidez = Math.max(1, renderer.getPixelRatio() - 0.35); renderer.setPixelRatio(nitidez); }
    if (modo === 'sala') { sala.update(paused ? 0 : dt, real); sala.render(); placeLugares(); return; }
    if (!paused) { step(dt); dirty = true; }
    if (modo === 'cidade') { if (!paused) cidade.update(dt, time); if (cctl.enabled) cctl.update(); cidade.render(renderer); placeMarcos(); return; }
    if (ctl.enabled && moveis[open] && !paused) { // a câmera acompanha quem está aberto no cartão
      foco(open, tmp).sub(ctl.target).multiplyScalar(1 - Math.exp(-3 * dt)); ctl.target.add(tmp); cam.position.add(tmp);
    }
    if (opera?.seguindo && ctl.enabled && !paused) { const P = opera.foco(opera.seguindo); tmp.set(P.x, 0.9, P.z).sub(ctl.target).multiplyScalar(1 - Math.exp(-3 * dt)); ctl.target.add(tmp); cam.position.add(tmp); }
    if (ctl.enabled) ctl.update();
    // de longe, a sombra principal pode atualizar com menos frequência
    if (dirty) { dirty = false; cam.updateMatrixWorld(); economizar(); if (quadro % (vista ? 2 : 3) === 0) key.shadow.needsUpdate = true; if (quadro % 4 === 1) sun.shadow.needsUpdate = true; quadro++; renderer.render(scene, cam); placePins(); }
  }

  if (calm) sprint?.irPara(62); // quadro parado no meio do desenvolvimento
  if (OPERA) story.esconder(); else story.still(); for (let i = 0; i < 60; i++) step(1 / 30); // acomoda as poses iniciais
  resize(); addEventListener('resize', resize);
  if (!calm) { // abre diante do logotipo cromado da recepção e recua até mostrar o escritório
    const t = new THREE.Vector3(-3.7, 1.8, 14.0);
    cam.position.copy(at(t, distFor(1.9, 1.05), 1.22, 1.42)); ctl.target.copy(t); cam.lookAt(t);
    fly(HOME.target, homeDist(), HOME.az, HOME.polar, 2.8, 0.5);
  }
  setPaused(calm);
  renderer.setAnimationLoop(frame);
  document.body.classList.add('pronto');
  if (OPERA) await ligarOperacao();
  let visto = OPERA; if (!OPERA) try { visto = !!sessionStorage.getItem('offVisto'); } catch {}
  if (!visto) setTimeout(() => { if (open || guiado || modo !== 'escritorio') return; $('#boas-vindas').hidden = false; document.body.classList.add('boas-vindas'); }, calm ? 0 : 1800); // enquanto a câmera recua do logotipo
  // com a cena aberta, chega a Lia completa; as outras versões completas são baixadas quando alguém chega perto
  const nova = person.leve ? distancia.pedir(person) : Promise.resolve(false);
  // quem ficou com o corpo antigo recebe as malhas detalhadas, uma pessoa por vez para não travar
  const detalhes = (async () => { for (const [i, p] of equipe.entries()) { if (p.leve || !fitas[i].fita) continue; const g = await modelo(`${p.look.id}-completo`); if (g) { p.completar(g); dirty = true; } await new Promise((ok) => setTimeout(ok)); } return true; })();
  verVista(); paintStatus();
  if (import.meta.env.DEV) window.__sala = { opera, sala3d: room.root, nova, distancia, irSala, sairSala, get sala() { return sala; }, mostrarSlide, irCidade, irEscritorio, get modo() { return modo; }, get cidade() { return cidade; }, get cctl() { return cctl; }, sprint, fluxo, idas, detalhes, economizar, renderer, story, robot, person, equipe, deveres, step, cam, ctl };
}
