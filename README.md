# off.ice: escritório virtual da agência

Escritório em 3D de uma agência, com seis setores, 16 pessoas e cinco IAs. Sete projetos fictícios passam por seis etapas: primeiro contato, estratégia, criação, desenvolvimento, lançamento e entrega. A cada sprint concluída, todos avançam, e o Rui leva as pastas de um setor ao outro. Nomes, projetos, clientes e serviços são fictícios.

```powershell
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/
```

## Modo de operação (local)

Com `npm run dev` aberto, entre em http://localhost:5173/operacao. É o escritório trabalhando de verdade, com respostas prontas no lugar da IA. Só existe no servidor de desenvolvimento: não entra em `dist/`, e a vitrine funciona sem ele.

- **Rodar o dia** faz o plano, as tarefas e o resumo sem esperar o horário. As entregas que saem da empresa param na **Fila**, com no máximo cinco pedidos.
- Aprovar só conclui a tarefa. Nada é publicado nem enviado.
- Os dados ficam em `dados/operacao.db`, fora do git. **Rotina > Recomeçar o ensaio** apaga tudo.

- `operacao/regras.js`: cadeiras, quem revisa quem, tipos de tarefa, limite da fila, horários e duração de cada passo.
- `operacao/respostas.js`: a camada de respostas. Para ligar IA em um funcionário, escreva uma fonte com os mesmos métodos, registre em `FONTES` e troque o `ocupante` da cadeira.
- `operacao/textos.js`: os textos prontos. `motor.js`: o caminho da tarefa e a rotina. `banco.js`: as tabelas (SQLite do próprio Node, versão 24). `servidor.js`: os endereços `/__operacao/`.
- `src/office/operacao/`: a tela (`tela.js`), a cena (`cena.js`) e o que cada situação vira na cena, com os caminhos da planta (`roteiro.js`).
- Testes: `node --test operacao/teste.mjs` (banco temporário, não toca no ensaio).

## Vitrine

- `src/office/content.js`: todos os textos, nomes e pontos clicáveis. Comece por aqui.
  - `PASSEIO`: as nove paradas do passeio guiado (abre pelo cartão de boas-vindas ou pelo botão "Passeio").
  - `CONTATO`: para onde vai o formulário "Quero o meu". Preencha `whatsapp` (só números, com país e DDD) ou `email`. Vazio, o formulário avisa que é uma demonstração e não envia nada.
  - O cartão de boas-vindas aparece uma vez por sessão do navegador.
- `src/office/materials.js`: paleta de cores e artes dos cartazes.
- `src/office/room.js`: a sala e o que há em cada setor. Os móveis vêm do Blender: `movel(pai, 'cadeira', x, y, z, giro, { a: cor })`.
- `src/office/moveis.js`: carrega o kit de móveis (`public/modelos/moveis.glb`), pinta cada peça e aplica os pisos.
- `modelagem/moveis/`: os móveis, os tecidos e a sombra do chão.
- `montador.html`: o montador de personagem, em http://localhost:5173/montador.html. Grava em `src/office/fichas.js`. É ferramenta interna e não entra no build. Por enquanto só muda o corpo antigo, esculpido por código, que o site usa quando um modelo do Blender falha.
- `src/office/aparencia.js`: tudo que o montador permite ajustar.
- `src/office/team.js`: a ficha de cada pessoa (pele, cabelo, roupa, lugar, rotina). Para mudar ou criar alguém, comece aqui.
- `src/office/head.js`, `hair.js` e `person.js`: rosto, penteados, corpo, roupas e gestos. `sculpt.js` é a ferramenta de escultura.
- `public/pessoas/`: modelos prontos, gerados por `scripts/esculpir.mjs`. O Vite os refaz sozinho quando as fichas mudam.
- `src/office/robot.js`: o molde dos robôs. `ais.js`: a ficha e o ciclo de cada IA.
- `src/office/setores.js`: os setores, quem trabalha em cada um e o que entregam.
- `src/office/sprint.js`: a lista central de tarefas e o motor da sprint. A cena, o quadro e os cartões leem `situacao()`; para usar dados reais, troque só essa função.
- `src/office/projetos.js`: os projetos e as tarefas de cada um.
- `src/office/fluxo.js`: as etapas, as viagens do Rui e em que setor cada projeto está. `passeio.js` cuida dos caminhos e das portas.
- `src/office/sala.js`: a sala de reunião em primeira pessoa (botão "Reunião"). O visitante diz o nome, a porta abre, ele olha em volta, anda, senta e a Lia apresenta. As falas e as telas da TV ficam em `REUNIAO`, no `content.js`. A sala é modelada em `modelagem/sala` e a luz vem pronta em imagens (`public/modelos/sala`).
- `modelagem/`: os 16 personagens, feitos no Blender. `src/office/boneco.js` os leva para o site em duas versões: a leve abre com a cena e a completa chega quando alguém se aproxima (`public/modelos/pessoas`). A comparação da Lia com a versão por código fica em `/comparar.html`.
- `src/office/cidade.js`: a cidade em miniatura, visão macro do ecossistema (sede da off.ice com o andar em obra e os clientes fictícios). Abre pelo botão "Ver a cidade" ou afastando a roda do mouse no escritório inteiro. O chão é uma planta única desenhada num canvas (ruas, rotatórias, faixas, calçadas, gramados, estacionamentos); os lotes em relevo usam a mesma planta, e carros e pedestres seguem os mesmos traçados. Fachadas são módulos em escala real; os letreiros dos clientes são letras de volume na fonte da marca. Pós-processamento próprio (oclusão de ambiente e um leve desfoque de maquete) só na cidade. Quando um projeto muda de etapa, um drone sai da sede até o cliente.
- `src/office/idas.js`: as saídas da mesa (café na copa, reunião por vídeo, gravação no estúdio). `passeio.js` faz quem anda desviar de quem está em pé.
- `src/office/story.js`: o ciclo de trabalho (monta, leva, avalia, aprova).
- `src/office/main.js` e `ui.css`: câmera, painel e botões.

`classico.html` (com `src/main.js`, `src/style.css` e `public/assets/`) é o estudo anterior, muito próximo do site de referência. Não publicar; não entra no `npm run build`.
