import * as THREE from 'three';
import { C, mat, canvasTexture } from './materials.js';
import { add, box, DESK_Y } from './room.js';
import { PROJETOS } from './projetos.js';
import { SETORES } from './setores.js';
import { andarilho, caminhar, naMesa, trajeto } from './passeio.js';

// O caminho de um projeto pela agência. A cada sprint, todos avançam uma etapa; o Rui leva as pastas.
export const ETAPAS = [
  { nome: 'Primeiro contato', setor: 's-comercial', em: 'no Comercial', ao: 'ao Comercial', com: 'caio', faz: 'entende o pedido e prepara a proposta' },
  { nome: 'Estratégia', setor: 's-estrategia', em: 'na Estratégia', ao: 'à Estratégia', com: 'dora', faz: 'define público, mensagem e canais' },
  { nome: 'Criação', setor: 's-criacao', em: 'na Criação', ao: 'à Criação', com: 'gil', faz: 'cria a identidade e as telas' },
  { nome: 'Desenvolvimento', setor: 's-dev', em: 'no Desenvolvimento', ao: 'ao Desenvolvimento', com: 'bia', faz: 'constrói em uma sprint' },
  { nome: 'Lançamento', setor: 's-trafego', em: 'no Tráfego', ao: 'ao Tráfego', com: 'leo', faz: 'publica e divulga a campanha' },
  { nome: 'Entrega', setor: 's-operacoes', em: 'em Operações', ao: 'a Operações', com: 'helena', faz: 'fecha as contas e entrega os resultados' },
];
const CICLO = 182, n = PROJETOS.length; // são sete: um por etapa, mais a entrega da sprint que acabou de terminar
// viagens de cada ciclo: de que etapa para qual, e a partir de que segundo da sprint
// `qual` é a posição do projeto em relação ao que está na sprint (0): 1 é o próximo, -1 o anterior
const VIAGENS = [{ de: 3, para: 4, desde: 0, qual: -1 }, { de: 4, para: 5, desde: 44, qual: -2, conclui: -3 }, { de: 2, para: 3, desde: 84, qual: 1 }, { de: 1, para: 2, desde: 112, qual: 2 }, { de: 0, para: 1, desde: 120, qual: 3 }];
const projeto = (ciclo, qual) => (((ciclo + qual) % n) + n) % n;
/** em que etapa cada projeto está quando o ciclo começa, antes das viagens */
const inicial = (ciclo) => { const r = []; for (const [qual, etapa] of [[0, 3], [1, 2], [2, 1], [3, 0], [-1, 3], [-2, 4], [-3, 5]]) r[projeto(ciclo, qual)] = etapa; return r; };

export function createFluxo({ scene, equipe, sprint, onChange, pausa }) {
  const quem = (id) => equipe.find((p) => p.look.id === id), rui = andarilho(quem('rui')), mesa = rui.p.look.posto, local = (e) => (ETAPAS[e].setor === 's-dev' ? 's-po' : ETAPAS[e].setor);
  /** onde o Rui para ao visitar a etapa e o lugar da pasta sobre a mesa */
  const visita = ETAPAS.map((e) => { const p = quem(e.com).look.posto; return e.com === 'leo' ? naMesa(p, 1.25, 0.15) : e.com === 'helena' ? naMesa(p, 1.3, 0.3) : naMesa(p, 0.1, 1.85); });
  const apoio = ETAPAS.map((e) => { const p = quem(e.com).look.posto, v = naMesa(p, 0.46, e.com === 'leo' || e.com === 'helena' ? 0.95 : 1.2); return new THREE.Vector3(v.x, DESK_Y + 0.02, v.z); });

  const pastas = PROJETOS.map((x) => {
    const g = new THREE.Group(); scene.add(g); add(g, box(0.31, 0.025, 0.23, 0.008), mat(x.cor, 0.7)); add(g, box(0.1, 0.027, 0.04, 0.006), mat(x.cor, 0.7), -0.08, 0, -0.125);
    const capa = canvasTexture(256, 180, (c, W, H) => { c.fillStyle = C.creme; c.fillRect(0, 0, W, H); c.fillStyle = x.cor; c.beginPath(); c.arc(62, 90, 34, 0, 7); c.fill(); c.fillStyle = '#22302f'; c.fillRect(114, 62, 112, 18); c.fillRect(114, 96, 76, 12); }); const f = add(g, new THREE.PlaneGeometry(0.22, 0.15), new THREE.MeshStandardMaterial({ map: capa, roughness: 0.9 }), 0, 0.014, 0.005, -Math.PI / 2); f.castShadow = false; return g;
  });
  let ciclo = 0, etapa = inicial(0), fila = [], atual = null, passo = '', espera = 0, chave = ''; const gestos = {}, alvo = new THREE.Vector3(), colo = new THREE.Vector3(), deitada = new THREE.Quaternion(), emMaos = new THREE.Quaternion(), giro = new THREE.Euler();
  // viagens que ficaram para trás (o Rui atrasou) passam para o ciclo seguinte, na frente
  const novoCiclo = () => { fila = [...fila, ...VIAGENS.map((v) => ({ ...v, i: projeto(ciclo, v.qual), ciclo, desde: v.desde }))]; };
  novoCiclo();
  let lugar = 's-operacoes';
  const sairDaMesa = () => [naMesa(mesa, 1.05, 0), naMesa(mesa, 1.05, -0.75)], ir = (setor, fim) => { const r = [...(rui.p.sentado ? sairDaMesa() : []), ...trajeto(lugar, setor, fim)]; lugar = setor; rui.rota = r; rui.giro = null; };

  const api = {
    get etapa() { return etapa; }, legenda: '', rui, pastas, visita,
    /** gesto que o fluxo pede a alguém agora; null deixa a pessoa na própria rotina */
    gesto: (id) => gestos[id] ?? null,
    /** projeto que está em um setor, com a etapa */
    no: (setor) => PROJETOS.map((x, i) => ({ ...x, etapa: ETAPAS[etapa[i]], i })).filter((x) => x.etapa.setor === setor),
    update(dt) {
      const { t } = sprint.sit, c = Math.floor(sprint.tempo / CICLO), p = rui.p; for (const k in gestos) delete gestos[k];
      if (c !== ciclo) { ciclo = c; novoCiclo(); }
      p.olhar = null; api.legenda = '';
      const cafe = !atual && pausa?.(); // o Rui está na copa: as viagens esperam ele voltar
      if (!atual && !cafe && fila.length && (fila[0].ciclo < ciclo || t >= fila[0].desde)) {
        atual = fila.shift(); passo = 'buscar'; ir(local(atual.de), visita[atual.de]);
      }
      if (atual) {
        const { de, para, i } = atual, nome = PROJETOS[i].nome, e = passo === 'buscar' ? de : para, anfitria = quem(ETAPAS[e].com), leva = passo === 'levar';
        api.legenda = leva ? `Rui leva ${nome} ${ETAPAS[para].ao}` : `Rui vai buscar ${nome} ${ETAPAS[de].em}`;
        if (!rui.rota.length) { // chegou: conversa, e a pasta troca de mãos no meio
          const A = anfitria.root.position; rui.giro = Math.atan2(A.x - p.root.position.x, A.z - p.root.position.z); p.olhar = A;
          if (anfitria.sentado) { espera += dt; anfitria.olhar = p.root.position; gestos[anfitria.look.id] = (espera < 2.2) === leva ? 'ouvir' : 'falar'; }
          const conversa = leva ? 5.2 : 3.4; api.legenda = leva ? `Rui apresenta ${nome} a ${anfitria.look.nome}` : `${anfitria.look.nome} entrega ${nome} a Rui`;
          if (leva && espera > 2.8 && !atual.entregue) { if (atual.conclui) etapa[projeto(atual.ciclo, atual.conclui)] = 0; etapa[i] = para; atual.entregue = true; } // quem terminou libera o lugar e um novo pedido chega ao Comercial
          if (espera > conversa) { espera = 0; if (leva) { atual = null; if (!fila.length || t < fila[0].desde) { const r = [...trajeto(lugar, 's-operacoes', naMesa(mesa, 1.05, -0.75)), naMesa(mesa, 1.05, 0), { x: mesa.x, z: mesa.z, fim: true }]; lugar = 's-operacoes'; rui.rota = r; rui.giro = null; } } else { passo = 'levar'; ir(local(para), visita[para]); } }
        }
        gestos.rui = rui.rota.length ? (leva ? 'carregar' : 'andar') : (espera < 2.2) === leva ? 'falar' : leva && espera < 2.8 ? 'carregar' : 'ouvir';
      } else if (!p.sentado && !cafe) gestos.rui = 'andar';
      const noColo = atual && !atual.entregue && (passo === 'levar' || espera > 1.9) ? atual.i : -1;
      if (!cafe) caminhar(rui, dt, !atual);
      // pastas: no colo do Rui ou sobre a mesa de quem cuida da etapa
      colo.set(0.03, 1.2, 0.29).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p.root.rotation.y).add(p.root.position); emMaos.setFromEuler(giro.set(1.15, p.root.rotation.y, 0, 'YXZ'));
      PROJETOS.forEach((x, i) => {
        const g = pastas[i], maos = i === noColo, posto = quem(ETAPAS[etapa[i]].com).look.posto; alvo.copy(maos ? colo : apoio[etapa[i]]); if (!maos && etapa.some((y, k) => y === etapa[i] && k < i)) alvo.y += 0.028; // duas na mesma mesa: empilha
        const longe = g.position.distanceTo(alvo), k = g.userData.pronta ? 1 - Math.exp(-(maos ? 16 : 9) * dt) : 1; if (longe > 3.5 && g.userData.pronta) g.position.copy(alvo); else g.position.lerp(alvo, k);
        g.quaternion.slerp(maos ? emMaos : deitada.setFromEuler(giro.set(0, posto.giro + Math.PI + 0.12, 0)), k); g.userData.pronta = true;
      });
      const k = `${api.legenda}${etapa}`; if (k !== chave) { chave = k; onChange?.(); }
    },
  };
  return api;
}
export const setorDaEtapa = (e) => SETORES.find((s) => s.id === ETAPAS[e].setor);
