# Mapas: investigação, proposta e o que foi construído

[← Início](Home.md)

As seções 1 a 4 registram a investigação e a proposta como foram feitas. O resultado da execução, com as medições novas e as decisões, está na [seção 5](#5-o-que-foi-construído-2026-12-01).

Investigação de 2026-12-01 dos dois mapas (ilha e mundo subaquático), feita com dados: as posições vêm do código (`build-map-phase5.mjs`, `PassionParkArea.js`, `StuntPark.js`, `UnderwaterWorld.js`) e a área de terra vem da imagem do mapa. Para reproduzir:

```bash
cd game
node scripts/assets/analyze-maps.mjs   # métricas + docs/img/maps/*-coverage.webp
node scripts/archive/propose-maps.mjs   # proposta + docs/img/maps/*-proposal.webp
```

**Critério de cobertura:** um ponto de interesse "ocupa" o terreno num raio de 16 m, que é o que cabe na tela ao redor dele com a câmera padrão. Terra fora desse raio conta como **zona morta**. Na proposta, a estrada também conta (raio de 7 m), porque dá propósito ao trecho.

---

## 1. A ilha hoje

![Cobertura da superfície](img/maps/surface-coverage.webp)

| Medida | Valor |
|---|---|
| Terra navegável | 13.915 m² (oeste 7.288 · leste 6.627) |
| Terra sem conteúdo (zona morta) | **27%** (oeste **37%** · leste **16%**) |
| Percurso pelas 9 áreas | **282 m**, cerca de **33 s** dirigindo |
| Distância típica entre áreas | 27–32 m (vizinho mais próximo); só a Máquina do Tempo (42 m) e o hub do Parque (61 m) ficam isolados |

### O que os dados mostram

1. **Não há jornada.** Com 27–32 m entre áreas e a câmera cobrindo ~30 m, quase sempre há duas áreas na tela ao mesmo tempo. Uma área nunca aparece sozinha no horizonte para o visitante decidir ir até ela: tudo chega ao mesmo tempo, e a ilha inteira se cruza em meio minuto.
2. **A ilha "lotada" é a que tem mais terra morta.** No oeste, 6 áreas se espremem no centro (Carreira, Projetos, Lab, Social e Início, com a mesa de salto no meio delas), enquanto o **lobo sul, logo atrás do spawn**, é a maior zona morta do mapa. A primeira coisa às costas do visitante é terreno vazio.
3. **A ilha leste não está vazia, está muda.** Os 5 distritos do Parque das Paixões (Agro, Tech, Negócios, Música e Musculação) têm conteúdo 3D completo, mas nenhum tem pin nem rótulo no mapa. Por isso aparecem como praças vazias. *(Correção feita na execução: a análise usou o centro da área do Parque, (36, 10). O pin do mapa fica no respawn `circuit`, na cabeceira leste da ponte central, em (9,5, 8), e não sobre a Arena. Não havia sobreposição a corrigir.)*
4. **A ordem narrativa zigue-zagueia.** O caminho Início → Carreira → Projetos → Lab → Social → Santuário → Conquistas → Máquina do Tempo → Parque cruza a ilha oeste de sul a norte, volta a oeste e salta para o nordeste. A ideia de "linha do tempo" não existe no espaço: a Carreira é um ponto, não um percurso.
5. **Conflitos de uso:** a mesa de salto fica no meio de Lab e Carreira, com os raios sobrepostos. A Passagem Subaquática está no fim de um píer isolado, fora de qualquer fluxo.
6. **O mapa de UI:** os rótulos se atropelam no oeste ("Lab & Dados" fica sob o marcador do carro, e "Projetos" sai do seu losango). Não há minimapa no HUD; só a bússola.

## 2. O subaquático hoje

![Cobertura do subaquático](img/maps/underwater-coverage.webp)

| Medida | Valor |
|---|---|
| Bacia navegável (r ≤ 72 m) | 16.284 m² |
| Bacia sem conteúdo | **48%** |
| Distribuição | **14 de 19** pontos na metade norte; a metade sul, onde fica o spawn, é deserta |
| Circuito de argolas | 184 m (~34 s): o trecho bem resolvido |

O visitante chega pelo farol, no sul, e tudo está ao norte. Metade do mundo é cenário sem motivo para ir até lá. A profundidade não significa nada: as cápsulas técnicas ficam na mesma cota que o resto.

---

## 3. Proposta: "a ilha é a linha do tempo"

![Proposta da superfície](img/maps/surface-proposal.webp)

**A ideia:** o logo da marca é um "T" cuja barra é uma linha do tempo com marcos, terminando num **ponto vermelho, o "agora"**. A proposta faz o mapa *ser* esse logo. Uma estrada em anel percorre o arquipélago em ordem cronológica, com **33 marcos de ano (1994→2026)** no acostamento. O anel termina no ponto vermelho da **Máquina do Tempo (2026 · agora)**, que fecha o ciclo e leva de volta a 1994. Quem dirige a estrada lê a vida do Victor na ordem. Quem abre o mapa vê o logo.

| Mudança | Por quê |
|---|---|
| **Estrada-anel cronológica** com marcos de ano e capítulos: Início (1994) → **Formação** ✦ (2000–12) → Carreira (2012–20) → **Oficina** ✦ (2018–24) → Social → Santuário → Conquistas → **nova ponte** ✦ → Máquina do Tempo (2026 · agora) → os 5 distritos das Paixões → ponte central → Início | Dá direção e narrativa; substitui o zigue-zague por um percurso único e legível |
| **Formação** ✦ no lobo sul (a maior zona morta, atrás do spawn) | Ocupa o pior vazio com o capítulo que hoje não existe: as pedras da Carreira de 1994–2012 saem do aglomerado e viram um trecho de estrada |
| **Oficina** ✦ = Projetos + Lab Dados | Acaba com a duplicação (4 dos 6 itens do Lab repetem os Projetos) e libera espaço no oeste lotado. Projetos = casos; experimentos viram uma parede "em teste" dentro da Oficina |
| **Nova ponte** ✦ entre Conquistas e a Máquina do Tempo | Fecha o anel; sem ela, a Máquina do Tempo é um beco sem saída |
| **Máquina do Tempo = "agora"** em vermelho, e viagem de volta a 1994 | Cumpre a promessa do nome e amarra a experiência ao logo |
| **Distritos das Paixões com pin e rótulo** | O conteúdo já existe; falta aparecer |
| Mesa de salto → **Pista de testes** no sudoeste da ilha leste | Tira o conflito com a Oficina e ocupa um vazio |

**Efeito medido:** a terra morta cai de **27% para 23%**, e o percurso deixa de ser um zigue-zague de 282 m para virar um **anel de 539 m**. Para ser honesto: a ilha é pequena (terreno de 192 m), e o anel leva ~0,9 min. Para virar uma jornada de 2–3 min sem encher linguiça, há dois caminhos combináveis:
1. ampliar o terreno para ~256 m, mantendo o desenho e espaçando os capítulos a 45–70 m, de modo que caiba **uma área por tela**;
2. ritmar com **paradas narrativas** nos marcos (o carro desacelera, o ano acende e uma frase aparece), como capítulos de um documentário.

### Subaquático: espiral descendente, "mais fundo = mais técnico"

![Proposta do subaquático](img/maps/underwater-proposal.webp)

- O **spawn vai para o centro**, e uma **trilha em espiral** de 624 m desce do raso (Naufrágio, Jardim de Corais) ao fundo. As cápsulas ficam em cotas crescentes (GitOps → Dados → WebGPU → OSS) até a **Cápsula Arquitetura** ✦ no **Abismo** ✦, o ponto mais fundo da bacia. A profundidade ganha significado: descer é entrar nas camadas da stack.
- A metade sul ganha o **Jardim de Corais** ✦ (o cartão-postal: corais, cardumes, a superfície cintilando no alto) e o **Abismo** ✦ (escuro, com bioluminescência).
- **Efeito medido:** a bacia sem conteúdo cai de **48% para 21%**.

### Mapa de UI (as duas camadas)

- O mapa desenha a **estrada como linha do tempo**, com os anos nos marcos e os capítulos visitados preenchidos. O "agora" pulsa em vermelho.
- Os rótulos ganham **anticolisão** (deslocamento automático quando se sobrepõem) e somem em zoom distante.
- Um **minimapa circular no HUD**, no padrão dos jogos de referência: norte fixo, a estrada em destaque e o próximo capítulo indicado.
- No subaquático, o mapa mostra a **espiral e a cota** de cada cápsula: um corte lateral com a profundidade, além da vista de cima.

## 4. Metas e ordem de execução

| Meta | Hoje | Alvo |
|---|---|---|
| Terra morta (superfície) | 27% | < 15% (com terreno ampliado) |
| Bacia sem conteúdo (subaquático) | 48% | < 25% |
| Áreas simultâneas na tela (câmera padrão) | 2–3 | 1 |
| Percurso narrativo completo | 33 s em zigue-zague | 2–3 min em anel, com paradas |
| Conteúdo sem pin no mapa | 5 distritos | 0 |

1. **Rápido (1–2 dias):** pins e rótulos dos 5 distritos; separar o pin do Parque da Arena Acrobática; anticolisão de rótulos; mover a mesa de salto.
2. **Narrativa (3–5 dias):** estrada-anel com marcos de ano (`build-map-phase5.mjs` já gera estradas e layout); Formação no lobo sul; nova ponte; Máquina do Tempo fechando o ciclo.
3. **Conteúdo (3–5 dias):** fusão Projetos + Lab em Oficina; espiral subaquática com Jardim de Corais, Abismo e Cápsula Arquitetura.
4. **Escala (avaliar):** terreno de 256 m, mantendo a performance (ver plano de melhorias, item 2.1).

---

## 5. O que foi construído (2026-12-01)

![Superfície construída](img/maps/surface-built.webp)

![Subaquático construído](img/maps/underwater-built.webp)

Medido com `node scripts/assets/analyze-maps.mjs --built`, com o mesmo critério da proposta: ponto de interesse a ≤ 16 m, e estrada ou trilha a ≤ 7 m.

| Meta | Antes | Proposta | Construído |
|---|---|---|---|
| Terra morta (superfície) | 27% | 23% | **19%** (oeste 26%, leste 11%) |
| Bacia sem conteúdo (subaquático) | 48% | 21% | **27%** |
| Percurso narrativo | 282 m em zigue-zague, ~33 s | anel de 539 m | **anel de 554 m** com 33 marcos, ~1,1 min só dirigindo |
| Conteúdo sem pin no mapa | 5 distritos | 0 | **0** |

### Superfície

- **Estrada-anel cronológica.** O traçado está em `sources/data/timelineRoad.js`, a fonte única do builder e do jogo. A estrada passa por Início (1994) → Formação → Carreira (2017) → Projetos (2019) → Lab (2021) → Social (2022) → Santuário (2023) → Conquistas (2024) → ponte nova (2025) → Máquina do Tempo (2026) → distritos → ponte central → Início. Os anos-âncora seguem `data/timeline.js` (Origens 1994–2011, UNICAMP 2012–16, Indústria 2017–19, Dados 2019–21, depois Transformação). O atalho Carreira → Ponte Norte → Santuário e o acesso ao píer continuam como ramais.
- **Marcos de ano** (`World/TimelineRoad.js`): são 33 placas, desenhadas em 2 malhas para não pesar nas draw calls. Ao passar por um marco, a placa acende e mostra **o fato real daquele ano**, tirado de `data/yearFacts.js` (ex.: 2005, primeiro blog). Ano sem fato só acende, nenhum texto foi inventado. Em 2026, a placa vermelha diz "agora" e a Máquina do Tempo leva de volta a 1994. Isso é o "ritmar com paradas" da proposta, sem frear o carro.
- **Formação** no lobo sul: uma praça e um laço de estrada com os anos 1994–2012 (Origens + UNICAMP). Ao entrar, aparece o capítulo. As pedras da Carreira continuam na área da Carreira: a Formação é um trecho de estrada com marcos, não uma área nova, e a contagem de áreas segue 9.
- **Ponte nova** entre Conquistas e a Máquina do Tempo: é uma cópia da ponte original, sobre um canal estreitado para ~4 m. A travessia foi testada dirigindo.
- **Máquina do Tempo:** o ponto principal continua abrindo o repositório no GitHub (decisão anterior). Foi acrescentado um segundo ponto, "Voltar a 1994", que leva ao Início. As duas promessas ficam de pé.
- **Mapa:** os 5 distritos agora têm pin roxo e nome. Também ganharam pin a Formação e a Pista de testes. A estrada aparece como linha do tempo, com um tique por ano e os anos-chave, e o progresso mostra "anos percorridos". A anticolisão de rótulos já existia (`Map.layoutLabels`) e passou a valer para os pins novos.
- **Mesa de salto → Pista de testes**, em (39, −13), entre Agro e Tech, fora do anel.
- **Minimapa circular no HUD**, com norte fixo e o carro no centro.
- De carona, saíram os respawns `onlyFans` e `test` (plano 1.3) e foi aberto um corredor sem árvores entre cada respawn e sua área (plano 1.7).

### Subaquático

Na proposta, a profundidade não tinha significado. Agora o fundo desce para o norte (`sources/data/underwaterLayout.js`). A chegada e o farol ficam no raso, ao sul. GitOps e Dados ficam a meia água, WebGPU e OSS mais fundo, e o **Abismo das Ruínas** é o ponto mais fundo da bacia (~−21 m), com brilho bioluminescente. A metade sul ganhou o **Jardim de Corais**. Uma **trilha luminosa** de pedras no fundo leva da chegada ao Jardim, ao Naufrágio, às cápsulas e ao Abismo. O mapa subaquático ganhou os dois pins novos.

### O que ficou de fora, e por quê

- **Fusão Projetos + Lab em "Oficina": feita em 2026-12-03.** A área Projetos virou a Oficina (8 projetos) e o Lab deixou de ser instanciado, sem mexer no `areas.glb`. A praça dele fica livre como parada da estrada, ao lado do marco de 2021.
- **Cápsula Arquitetura:** não foi criada. O único conteúdo real disponível (capítulo "Transformação Digital · GitOps & Open Source") repete a Cápsula GitOps. O Abismo ficou como o fundo do percurso, sem cápsula própria.
- **Spawn subaquático no centro:** a chegada já fica perto do centro, em (0, 13). O que faltava era motivo para ir ao sul, e isso o Jardim resolveu.
- **Terreno de 256 m (avaliado em 2026-12-03; decidido em 2026-12-19: fica em 192 m):** o anel tem 554 m, cerca de 1 min dirigindo. O desempenho **não** é o impedimento: a grade da grama acompanha a câmera (`World/Grass.js`) e árvores e flores têm contagem fixa. O impedimento é o layout:
  - `build-map-phase5.mjs` tem mais de mil linhas de coordenadas absolutas e regenera tudo a partir de `resources/backup-pre-phase5/`, apagando o que foi aplicado depois (logos do Social, remoção do OnlyFans), que precisa ser reaplicado;
  - pontes têm vão fixo, e há coordenadas absolutas também no jogo (rampas, distritos, pins, minimapa);
  - (resolvido em 2026-12-19) o tamanho do terreno vem só de `terrain.size`: UV do `Terrain.js`, minimapa do `Hud.js`, leito do `UnderwaterWorld.js`, `Map.js`, `Floor.js` e `Audio.js` leem dali;
  - sem conteúdo novo, o espaço extra fica vazio e a parcela de "terra morta" sobe.
  Antes de tentar: rodar o builder numa cópia e confirmar que ele reproduz o `static/` atual.
