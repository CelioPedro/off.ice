# Modelagem dos personagens

Cria os bonecos do escritório no Blender 5.3, sem abrir janela. Precisa da extensão MPFB (extensions.blender.org) e, para a pintura, do Python com numpy, scipy e Pillow.

| Etapa | O que faz |
|---|---|
| `forma.py` | as medidas do corpo e do rosto (`MACRO`, `FEICOES`, `ESTILO`) |
| `lab_rosto.py` | compara várias versões do rosto lado a lado antes de escolher |
| `1_corpo.py` | corpo, rosto e expressões |
| `2_pele.py` | separa a pele visível e prepara os mapas |
| `2b_pintar.py` (Python comum) | pele, sobrancelhas, lábios e olhos |
| `3_roupa.py` | camisa, camiseta e calça, com simulação de tecido |
| `3b_detalhes.py` | gola, punhos, bolso, botões, tênis e joias |
| `4_cabelo.py` | cabelo em mechas |
| `5_montar.py` | junta tudo |
| `5b_tecidos.py` (Python comum) | texturas de tecido |
| `6_exportar.py` | reduz, prende ao esqueleto e exporta |
| `7_leve.py` | a versão leve, para quem está longe |
| `texturas.py` (Python comum) | imagens do site: as de cada pessoa e as que todos dividem |

A pessoa vem da variável `PESSOA` (padrão: `lia`). As características saem de `src/office/team.js`: `node fichas.mjs` copia para `fichas.json`, `ficha.py` traduz para o modelo e `ajustes.json` guarda os retoques feitos à mão.

- Uma etapa: `PESSOA=caio sh run.sh 4_cabelo.py`
- Corpo e pele de várias pessoas: `sh base.sh caio bia`. Roupa: `sh roupa.sh caio bia` (cerca de 1 minuto por grupo de três).
- Conferir: `lab.sh` (rostos lado a lado), `lab_pele.py` (rosto pintado e cabelo), `lab_corpo.py` (corpo inteiro).
- Exportar as duas versões: `sh exportar.sh caio bia` e `python texturas.py comuns caio bia`.

Os arquivos intermediários ficam na pasta temporária do Windows (`office-bonecos/<pessoa>`; os da Lia aprovada, em `office-lia`).

No site, `src/office/boneco.js` carrega os modelos e os move com os gestos de `person.js`. A versão leve abre com a cena; a completa é baixada quando alguém chega perto, e só as últimas usadas ficam na memória. Se um modelo falhar, aquela pessoa aparece com o corpo antigo, esculpido por código.

Licença: a malha base e os controles do MPFB são CC0. Pele, roupa, cabelo e texturas foram feitos aqui.

## Sala de reunião

`sala/1_sala.py` modela a sala e o corredor; `sala/2_assar.py` calcula a luz e exporta; `sala/texturas.py` e `sala/3_mapas.py` (Python comum) cuidam das imagens. Tudo de uma vez: `sh sala/tudo.sh`. Para só ver como fica, `ETAPA=foto sh run.sh sala/1_sala.py`.

## Móveis dos setores

- `moveis/pecas.py`: todas as peças, com as ferramentas de `moveis/base.py`. Uma peça nova entra aqui.
- `sh run.sh moveis/1_kit.py`: calcula a sombra própria de cada peça e exporta `public/modelos/moveis.glb`. Com `previa` no fim, gera só as fotos.
- `python moveis/texturas.py`: madeira, tecido, couro, pedra e os pisos.
- Sombra no chão: **refaça sempre que um móvel mudar de lugar**. Com o site aberto em `npm run dev`, rode no console do navegador `(await import('/modelagem/moveis/planta.js')).salvar()` e depois `sh run.sh moveis/2_sombra.py caminho/planta.bin`.
