import * as THREE from 'three';
import { C, STATUS, canvasTexture, mat } from '../materials.js';
import { add, box, DESK_Y } from '../room.js';
import { createRobot } from '../robot.js';
import { AIS, createPanel } from '../ais.js';
import { andarilho, caminhar, naMesa, setTransito } from '../passeio.js';
import { CENAS, situacaoDe, montarLugares, rota } from './roteiro.js';

// A cena no modo de operação. Não há simulação aqui: posições e gestos saem do estado gravado no banco,
// e cada viagem do Rui com uma pasta corresponde a um evento "mudou de mãos".
const PASSO = 1.3, ALTURA_ROBO = 1.12, FONTE = "'Gabarito Variable', sans-serif";
const idDe = (look) => (look.id === 'pessoa' ? 'lia' : look.id); // na vitrine, a Lia tem o id "pessoa"

export function criarCena({ scene, equipe, room, etiquetas, aoClicar }) {
  const gente = {}, robos = {}, pastas = new Map(), viagens = []; let estado = null, ensaio = null, viagem = null, pintado = '';
  const ativos = ['bia', 'rui', 'lia', 'maya'], L = montarLugares(Object.fromEntries(equipe.filter((p) => ativos.includes(idDe(p.look))).map((p) => [idDe(p.look), p.look.posto])));
  for (const p of equipe) {
    const id = idDe(p.look); p.ausente = !ativos.includes(id); p.root.visible = !p.ausente; if (p.ausente) continue; // cargo ainda não ativado: mesa vazia
    const b = document.createElement('button'); b.className = 'op-etiqueta'; b.innerHTML = '<b></b><span></span>'; b.firstChild.textContent = p.look.nome; b.onclick = () => aoClicar(id); etiquetas.append(b);
    gente[id] = { id, p, ...andarilho(p), no: `mesa-${id}`, destino: `mesa-${id}`, etiqueta: b, placa: criarPlaca(naMesa(p.look.posto, -0.45, 1.1), p.look.posto.giro) };
  }
  setTransito(Object.values(gente).map((a) => a.p));
  for (const [id, dono] of [['nix', 'lia'], ['bip', 'rui'], ['lume', 'bia'], ['eco', 'maya']]) {
    const look = AIS.find((x) => x.id === id), robot = createRobot(look), painel = createPanel(look?.tela ?? 'variacoes'), casa = L[`casa-${id}`]; scene.add(robot.root); robot.root.add(painel.mesh); painel.mesh.visible = false; painel.mesh.position.set(0.72, 0.2, 0.12); painel.mesh.rotation.y = -0.3;
    robot.root.position.set(casa.x, ALTURA_ROBO, casa.z); robot.yaw = casa.giro; robos[id] = { id, dono, robot, painel, no: `casa-${id}`, destino: `casa-${id}`, rota: [], casa, tempo: 0 };
  }

  /** aviso de tarefa travada, em pé sobre a mesa */
  function criarPlaca({ x, z }, giro) {
    const g = new THREE.Group(); g.position.set(x, DESK_Y + 0.02, z); g.rotation.y = giro; g.scale.setScalar(1.3); g.visible = false; scene.add(g);
    const mapa = canvasTexture(200, 200, (c) => { c.fillStyle = '#26282a'; c.fillRect(0, 0, 200, 200); c.fillStyle = '#e0577f'; c.beginPath(); c.arc(100, 100, 74, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(89, 52, 22, 62, 10); c.fill(); c.beginPath(); c.arc(100, 138, 13, 0, 7); c.fill(); });
    for (const lado of [0, Math.PI]) { const f = new THREE.Group(); f.rotation.y = lado; g.add(f); const corpo = add(f, box(0.2, 0.2, 0.012, 0.004), mat('#26282a', 0.35), 0, 0.095, 0.045, -0.35); add(corpo, new THREE.PlaneGeometry(0.17, 0.17), new THREE.MeshBasicMaterial({ map: mapa }), 0, 0, 0.0075).castShadow = false; }
    return g;
  }
  function pasta(tarefa, dono) {
    let g = pastas.get(tarefa); if (g) return g; g = new THREE.Group(); scene.add(g); pastas.set(tarefa, g); g.userData = { em: dono };
    add(g, box(0.31, 0.025, 0.23, 0.008), mat('#6d7276', 0.5)); add(g, box(0.1, 0.027, 0.04, 0.006), mat('#c9ccd0', 0.4), -0.08, 0, -0.125);
    const f = add(g, new THREE.PlaneGeometry(0.24, 0.16), new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTexture(256, 180, (c) => { c.fillStyle = '#f4f4f3'; c.fillRect(0, 0, 256, 180); c.fillStyle = '#26282a'; c.font = `700 30px ${FONTE}`; c.fillText(`Tarefa ${tarefa}`, 22, 52); c.fillStyle = '#9a9ea2'; for (let i = 0; i < 3; i++) c.fillRect(22, 84 + i * 26, [200, 170, 120][i], 10); }) }), 0, 0.014, 0.004, -Math.PI / 2); f.castShadow = false;
    g.position.copy(apoio(dono)); g.rotation.y = L[`mesa-${dono}`].giro + Math.PI; return g;
  }
  const apoio = (id) => { const v = naMesa(gente[id].p.look.posto, 0.46, id === 'maya' || id === 'rui' ? 1.0 : 1.2); return new THREE.Vector3(v.x, DESK_Y + 0.02, v.z); };
  const soltar = (tarefa) => { const g = pastas.get(tarefa); if (!g) return; scene.remove(g); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } }); pastas.delete(tarefa); };

  // ---------- quem anda ----------
  function mandar(a, destino) {
    if (a.destino === destino) return; const indo = a.rota[0]?.no, r = rota(L, indo ?? a.no, destino); a.destino = destino; if (!r) return;
    a.giro = null; a.rota = (indo ? r : r.slice(1)).map((no, i, l) => ({ x: L[no].x, z: L[no].z, no, ...(i === l.length - 1 && L[no].sentar ? { fim: true, giro: L[no].giro } : {}) }));
  }
  function andar(a, dt) {
    const alvo = a.rota[0]; if (!alvo) a.giro = L[a.destino].giro ?? a.giro; if (!alvo && a.p.sentado) { a.p.velocidade = 0; const d = L[a.destino].giro - a.p.root.rotation.y; a.p.root.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-9 * dt)); return; }
    caminhar(a, dt * PASSO, false); if (alvo && a.rota[0] !== alvo) a.no = alvo.no;
  }
  const chegou = (a) => !a.rota.length;

  /** o Rui leva a pasta: vai até quem entregou, pega, anda até quem recebe e deixa na mesa */
  function levarPasta(rui, dt) {
    if (!viagem) { viagem = viagens.shift(); if (!viagem) return null; pasta(viagem.tarefa, viagem.de); viagem.fase = 'buscar'; viagem.t = 0; }
    const v = viagem, alvo = v.fase === 'buscar' || v.fase === 'pegar' ? v.de : v.para; mandar(rui, alvo === 'rui' ? 'mesa-rui' : `visita-${alvo}`);
    if (v.fase === 'buscar' && chegou(rui)) { v.fase = 'pegar'; v.t = 0; } if (v.fase === 'levar' && chegou(rui)) { v.fase = 'deixar'; v.t = 0; }
    v.t += dt; if (v.fase === 'pegar' && v.t > 1.1) v.fase = 'levar'; if (v.fase === 'deixar' && v.t > 0.9) { const g = pastas.get(v.tarefa); if (g) g.userData.em = v.para; viagem = null; }
    const parado = ['pegar', 'deixar'].includes(v.fase); return { gesto: v.fase === 'levar' ? 'carregar' : parado ? (rui.p.sentado ? 'ouvir' : 'falar') : 'andar', texto: v.fase === 'buscar' || v.fase === 'pegar' ? `Vai buscar uma pasta com ${nome(v.de)}` : `Leva uma pasta para ${nome(v.para)}`, olhar: parado && alvo !== 'rui' ? gente[alvo].p.root.position : null };
  }
  const nome = (id) => gente[id].p.look.nome, colo = new THREE.Vector3(), giroColo = new THREE.Euler(), quat = new THREE.Quaternion(), proj = new THREE.Vector3();

  function moverRobo(r, dt, tempo) {
    const pos = r.robot.root.position, dono = gente[r.dono], s = situacaoDe(estado, r.dono), chamado = s.tipo === 'assistente', destino = `${chamado ? 'pede' : 'casa'}-${chamado ? r.dono : r.id}`;
    if (r.destino !== destino) { const c = rota(L, r.rota[0] ?? r.no, destino); r.destino = destino; if (c) r.rota = r.rota[0] ? c : c.slice(1); }
    const alvo = r.rota[0] && L[r.rota[0]]; let olhar = r.casa.giro; r.robot.speed = 0;
    if (alvo) { const dx = alvo.x - pos.x, dz = alvo.z - pos.z, d = Math.hypot(dx, dz), v = 3.6 * dt; if (d <= v) { pos.x = alvo.x; pos.z = alvo.z; r.no = r.rota.shift(); } else { pos.x += (dx / d) * v; pos.z += (dz / d) * v; } olhar = d > 0.01 ? Math.atan2(dx, dz) : r.robot.yaw; r.robot.speed = 1; }
    else if (chamado) { const P = dono.p.root.position; olhar = Math.atan2(P.x - pos.x, P.z - pos.z); }
    const g = olhar - r.robot.yaw; r.robot.yaw += Math.atan2(Math.sin(g), Math.cos(g)) * (1 - Math.exp(-7 * dt));
    r.aoLado = chamado && !alvo; r.tempo = r.aoLado ? r.tempo + dt : 0; r.robot.status = chamado ? 'trabalhando' : 'livre'; r.robot.reach = r.aoLado ? 1 : 0; r.painel.mesh.visible = r.aoLado; if (r.aoLado) r.painel.draw(Math.min(1, r.tempo / 7), STATUS.trabalhando);
    r.robot.update(tempo, dt);
  }

  // ---------- quadros da parede: os dados do banco ----------
  function pintarQuadros() {
    const T = estado.tarefas, fila = T.filter((t) => t.estado === 'aguardando'), k = JSON.stringify([T.map((t) => [t.id, t.estado, t.titulo]), estado.dia, estado.hoje]); if (k === pintado) return; pintado = k;
    const COLUNAS = [['A fazer', ['a_fazer']], ['Fazendo', ['fazendo', 'travada']], ['Revisão', ['revisao']], ['Você', ['aguardando', 'espera_vaga']], ['Concluída', ['concluida']]];
    const linhas = (g, s, x, y, w, alto, max) => { let l = '', n = 0; for (const p of s.split(' ')) { if (g.measureText(`${l}${p}`).width > w && l) { if (++n === max) { g.fillText(`${l.trim()}…`, x, y); return; } g.fillText(l.trim(), x, y); y += alto; l = ''; } l += `${p} `; } g.fillText(l.trim(), x, y); };
    { const { ctx: g } = quadro.userData, w = 1536 / 5; g.fillStyle = '#f4f4f3'; g.fillRect(0, 0, 1536, 560);
      COLUNAS.forEach(([n, e], i) => { if (i % 2) { g.fillStyle = '#e6e7e8'; g.fillRect(i * w, 0, w, 560); } g.fillStyle = '#26282a'; g.font = `700 38px ${FONTE}`; g.fillText(n, i * w + 20, 56); const l = T.filter((t) => e.includes(t.estado)); (i === 4 ? l.slice(-5) : l.slice(0, 5)).forEach((t, j) => { const y = 84 + j * 94; g.fillStyle = t.estado === 'travada' ? '#b23a5e' : '#3c4043'; g.beginPath(); g.roundRect(i * w + 14, y, w - 28, 84, 8); g.fill(); g.fillStyle = '#ffffff'; g.font = `600 23px ${FONTE}`; linhas(g, t.titulo, i * w + 28, y + 27, w - 56, 25, 2); g.fillStyle = '#c3c6c9'; g.font = `400 20px ${FONTE}`; g.fillText(nome(t.responsavel), i * w + 28, y + 75); }); }); quadro.needsUpdate = true; }
    { const { ctx: g } = tv.userData; g.fillStyle = '#1d2022'; g.fillRect(0, 0, 768, 432); g.fillStyle = '#f1f2f4'; g.font = `700 54px ${FONTE}`; g.fillText('Operação', 44, 92); g.fillStyle = '#a9adb1'; g.font = `500 32px ${FONTE}`; g.fillText({ plano: 'Rui monta o plano do dia', espera: 'O trabalho começa às 9h', trabalho: 'Dia em andamento', resumo: 'Rui escreve o resumo' }[estado.dia?.fase] ?? 'Fora do expediente', 44, 142); g.fillStyle = '#f1f2f4'; g.font = `500 32px ${FONTE}`; g.fillText(`${T.filter((t) => t.estado === 'concluida').length} concluídas de ${T.filter((t) => t.estado !== 'recusada').length}`, 44, 372); tv.needsUpdate = true; }
    { const { ctx: g } = sala.userData; g.fillStyle = '#1d2022'; g.fillRect(0, 0, 512, 288); g.textAlign = 'center'; g.fillStyle = '#f1f2f4'; g.font = `700 ${fila.length ? 110 : 64}px ${FONTE}`; g.fillText(fila.length || 'off.ice', 256, fila.length ? 150 : 166); if (fila.length) { g.fillStyle = '#ffb02e'; g.font = `500 30px ${FONTE}`; g.fillText(fila.length > 1 ? 'pedidos esperam você' : 'pedido espera você', 256, 208); } sala.needsUpdate = true; }
  }
  const quadro = canvasTexture(1536, 560, () => {}), tv = canvasTexture(768, 432, () => {}), sala = canvasTexture(512, 288, () => {}); room.kanban.material.map = quadro; room.tv.material.map = tv; room.telaReuniao.material.map = sala;

  function porNoLugar() { // ao abrir ou recomeçar, cada um já está onde o banco diz, sem caminhada inventada
    viagens.length = 0; viagem = null; for (const k of [...pastas.keys()]) soltar(k);
    for (const id in gente) { const a = gente[id], d = situacaoDe(estado, id).lugar, l = L[d]; a.rota = []; a.no = a.destino = d; a.giro = l.giro; a.p.sentado = l.sentar; a.p.root.position.set(l.x, 0, l.z); a.p.root.rotation.y = l.giro; }
    for (const t of estado.tarefas) if (t.estado === 'revisao') pasta(t.id, t.revisor);
  }

  return {
    gente, robos, get viagem() { return viagem; },
    /** recebe o retrato do banco e os eventos novos */
    receber(e) {
      const primeira = !estado || e.ensaio !== ensaio; estado = e; ensaio = e.ensaio; if (primeira) porNoLugar();
      else for (const v of e.eventos) if (v.tipo === 'mudou_de_maos') { viagens.push({ tarefa: v.tarefa, de: v.quem, para: v.para }); if (viagens.length > 4) viagens.shift(); }
      pintarQuadros();
    },
    redesenhar() { pintado = ''; if (estado) pintarQuadros(); },
    foco(id) { return gente[id]?.p.root.position; },
    update(dt, tempo) {
      if (!estado) return;
      for (const id in gente) {
        const a = gente[id], { p } = a, s = situacaoDe(estado, id), cena = CENAS[s.tipo], leva = id === 'rui' && (viagem || s.tipo !== 'conversa' || [viagens[0]?.de, viagens[0]?.para].includes('rui')) ? levarPasta(a, dt) : null; // no meio de uma conversa, só sai por uma pasta dele
        if (!leva) mandar(a, s.lugar); andar(a, dt); p.olhar = null; const parado = chegou(a), gestos = Array.isArray(cena.gestos) ? cena.gestos : cena.gestos[id];
        let modo = gestos[Math.floor(tempo / 4.5) % gestos.length];
        if (s.tipo === 'conversa') { const o = gente[s.com].p; modo = (Math.floor(tempo / 3.2) % 2 === 0) === !!s.revisor ? 'falar' : 'ouvir'; if (Math.hypot(o.root.position.x - p.root.position.x, o.root.position.z - p.root.position.z) < 3) p.olhar = o.root.position; else modo = s.revisor ? 'posar' : 'ouvir'; }
        if (s.tipo === 'assistente') { const r = robos[s.robo]; if (r.aoLado) p.olhar = r.robot.root.position; else modo = 'pensar'; }
        if (leva) { modo = leva.gesto; p.olhar = leva.olhar; } p.mode = parado || leva ? modo : 'andar';
        if (p.root.visible) p.update(tempo + a.p.look.posto.x, dt); else p.assentar(dt);
        const presa = estado.tarefas.find((t) => t.responsavel === id && t.estado === 'travada'), txt = leva && !['trabalho', 'rotina'].includes(s.tipo) ? leva.texto : cena.texto(s.tarefa, s), aviso = presa && s.tipo !== 'aguardando' ? 'travada' : cena.aviso ?? '';
        a.placa.visible = !!presa; if (a.escrito !== txt + aviso) { a.escrito = txt + aviso; a.etiqueta.lastChild.textContent = txt; a.etiqueta.dataset.aviso = aviso; a.etiqueta.title = txt; }
      }
      for (const id in robos) moverRobo(robos[id], dt, tempo);
      // pastas: na mão do Rui ou sobre a mesa de quem está com a tarefa
      const rui = gente.rui.p; for (const [tarefa, g] of pastas) {
        const minha = viagem?.tarefa === tarefa, maos = minha && viagem.fase === 'levar', t = estado.tarefas.find((x) => x.id === tarefa); if (!minha && !viagens.some((v) => v.tarefa === tarefa) && !['revisao', 'fazendo'].includes(t?.estado)) { soltar(tarefa); continue; }
        const dono = L[`mesa-${g.userData.em}`], k = 1 - Math.exp(-(maos ? 16 : 9) * dt); if (maos) { colo.set(0.03, 1.2, 0.29).applyAxisAngle(THREE.Object3D.DEFAULT_UP, rui.root.rotation.y).add(rui.root.position); quat.setFromEuler(giroColo.set(1.15, rui.root.rotation.y, 0, 'YXZ')); } else { colo.copy(apoio(g.userData.em)); quat.setFromEuler(giroColo.set(0, dono.giro + Math.PI + 0.12, 0)); }
        g.position.lerp(colo, k); g.quaternion.slerp(quat, k);
      }
    },
    /** etiquetas sobre as pessoas; quem se encostaria sobe um pouco */
    etiquetar(cam, largura, altura, livre = largura) {
      if (!estado) return; const postas = [];
      for (const a of Object.values(gente).sort((x, y) => x.p.root.position.z - y.p.root.position.z)) {
        const P = a.p.root.position; proj.set(P.x, 2.0 - a.p.postura * 0.4, P.z).project(cam); let x = (proj.x * 0.5 + 0.5) * largura, y = (0.5 - proj.y * 0.5) * altura - 14; const px = x, py = y, w = a.etiqueta.offsetWidth, h = a.etiqueta.offsetHeight, fora = x < 0 || x > livre + 40 || y < 0 || y > altura;
        x = Math.max(w / 2 + 8, Math.min(livre - w / 2 - 8, x)); for (let k = 0, o; !fora && k < 6 && (o = postas.find((e) => Math.abs(e.x - x) < (e.w + w) / 2 + 6 && Math.abs(e.y - y) < Math.max(h, e.h) + 5)); k++) y = o.y - o.h - 6;
        a.etiqueta.classList.toggle('fora', fora); a.etiqueta.style.setProperty('--haste', `${Math.round(py + 14 - y)}px`); a.etiqueta.style.setProperty('--pe', `${Math.round(Math.max(10, Math.min(w - 10, px - x + w / 2)))}px`); a.etiqueta.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - h).toFixed(1)}px)`; a.etiqueta.style.zIndex = Math.max(0, Math.round(y / 10)); if (!fora) postas.push({ x, y, w, h });
      }
    },
  };
}
