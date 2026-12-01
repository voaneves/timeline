# Áreas e conteúdo

[← Início](Home.md)

## Onde mudar o quê

| Quero mudar… | Arquivo |
|---|---|
| Textos da interface (pt-BR e en) | `game/sources/data/i18n.js` (as duas línguas têm as mesmas 355 chaves; `data-i18n` no HTML) |
| Capítulos da carreira | `game/sources/data/timeline.js` + texturas geradas por `game/scripts/generate-career-textures.mjs` (os destaques `AAAA · texto` também viram as notificações dos marcos de ano) |
| Traçado da estrada-anel, âncoras de ano, Formação, ponte do anel | `game/sources/data/timelineRoad.js` (depois, regenere a ilha: ver [Assets](03-Assets-e-pipeline.md)) |
| Fundo, Jardim de Corais, trilha e Abismo do subaquático | `game/sources/data/underwaterLayout.js` (+ `node scripts/generate-underwater-map.mjs`) |
| Projetos (6) | `game/sources/data/projects.js` + imagens em `game/static/projects/images/` |
| Experimentos do Lab (6) | `game/sources/data/lab.js` + `game/static/lab/images/` |
| Links do Social | `game/sources/data/social.js` |
| Conquistas (32) | `game/sources/data/achievements.js` (id, título, descrição, meta) |
| Mensagens do console | `game/sources/data/consoleLog.js` |

Ao adicionar uma conquista, use o mesmo id que o código passa a `achievements.setProgress(id, …)` ou `addProgress(id)`. Um id sem entrada em `achievements.js` é ignorado em silêncio, sem erro.

## Áreas da ilha

O `areas.glb` tem 9 filhos de primeiro nível, um por área. `World/Areas/Areas.js` liga cada um à sua classe. Ao entrar na zona (`boundingIn`), a área conta para a conquista `areas` (meta 9).

| Área (mapa) | Classe | O que tem |
|---|---|---|
| Início | `LandingArea` | spawn padrão, letras "VICTOR NEVES" (físicas, derrubáveis), quadro com o mapa |
| Carreira | `CareerArea` | pedras da linha do tempo 1994→2026, contador de 7 segmentos, card editorial por capítulo (`.tl-live`, acessível) |
| Social | `SocialArea` | 7 pedestais em arco com logos derrubáveis (X, YouTube, Contato, Site, GitHub, LinkedIn, Timeline), cada link ancorado no seu pedestal (`pedestal` em `data/social.js`), totem derrubável (`statueDown`) |
| Projetos | `ProjectsArea` | painel com os 6 projetos, imagens e navegação |
| Lab & Dados | `LabArea` | painel dos 6 experimentos, caldeirão, bancada |
| Santuário | `AltarArea` | feixe de luz; entrar conta oferendas (`vn_altar_count_v1`) e 5 entradas disparam o cataclismo |
| Conquistas | `AchievementsArea` | vitrine das conquistas e recompensas (pinturas do veículo) |
| Máquina do Tempo | `TimeMachineArea` | o ponto principal abre o repositório no GitHub; o segundo, "Voltar a 1994", leva ao Início e fecha o ciclo da estrada-anel |
| Parque das Paixões | `PassionParkArea` (nó `circuit`) + `ParkArcadeHud` | desafios, recordes e troféus do parque (`vn_park_records_v1`, `vn_park_trophies_v1`) |

As antigas áreas Boliche, Cookie, Cabine, Bastidores e Circuito (classes que nunca eram instanciadas) foram arquivadas em 2026-12-01.

## Estrada-anel cronológica

`World/TimelineRoad.js` põe 33 marcos de ano (1994 → 2026) ao longo da estrada-anel, no lado direito de quem segue a narrativa: Início (1994) → Formação (lobo sul, 1994–2016) → Carreira → Projetos → Lab → Social → Santuário → Conquistas → ponte do anel → Máquina do Tempo (2026, placa vermelha, "agora") → distritos das Paixões → ponte central → Início. Os anos-âncora ficam em `RING` (`data/timelineRoad.js`); os demais se distribuem pelo comprimento da estrada, sem cair dentro das praças, ao lado da ponte ou na rampa do Salto do Pôr do Sol. Postes e placas são 2 malhas (atlas de texto em canvas). Ao passar por um marco, a placa acende, o ano fica salvo (`vn_timeline_years_v1`) e, se `data/timeline.js` tiver um destaque daquele ano, ele aparece como notificação. Ano sem fato só acende. Entrar no lobo sul mostra o capítulo "Formação".

Fora das áreas: `StuntPark.js` (rampas de sentido único com setas animadas, turbo pads e aros aéreos; em cada par, uma rampa é de decolagem e a outra de pouso; trilhos sólidos e uma catraca anulam o movimento contra as setas; a tabletop, a "Pista de testes", fica em (39, −13), entre Agro e Tech), `OceanPassage.js` (boia de mergulho na baía sudoeste) e o mundo subaquático (`World/Underwater/`: cápsulas de dados, circuito de 8 argolas, farol de retorno, Jardim de Corais ao sul, trilha luminosa do fundo e Abismo das Ruínas ao norte). O visual subaquático usa areia pálida com cáusticas em rede (voronoi com distorção por perlin e manchas de luz), feixes de sol finos, a superfície vista de baixo (só renderiza por baixo, para não cobrir a câmera de jogo), neve marinha (`MarineLife.setMarineSnow`) e névoa de profundidade definida em `WorldManager.enterUnderwater`.

## Respawns e mapa

Os pontos de respawn são os nós de `game/static/respawns/respawnsReferences.glb` (`respawn<Nome>`). Hoje: `landing` (padrão), `altar`, `bonfire`, `projects`, `lab`, `career`, `social`, `bridge`, `controls`, `circuit`, `timeMachine` e `achievements` (`onlyFans` e `test` saíram em 2026-12-01). O builder deixa um corredor sem árvores entre cada respawn e o centro da sua área. Sem nome, o player volta ao respawn mais próximo (`Respawns.getClosest`).

O mapa (`Map.js`, tecla M) tem 9 pins de área com teleporte (`achievements`, `altar`, `career`, `circuit`, `lab`, `landing`, `projects`, `social`, `timeMachine`; são eles que contam para "áreas descobertas") e pins especiais: os 5 distritos do Parque (roxos), o capítulo Formação, a Arena Acrobática e a Pista de testes, a Passagem Subaquática e, debaixo d'água, o farol, as 4 cápsulas, o Jardim de Corais e o Abismo. Distritos e Formação teleportam para o ponto mais próximo da estrada-anel, já no sentido da narrativa (`moveTo` recebe `r` com a frente do carro em `(cos r, 0, −sin r)`). O pin de mergulho chama `worldManager.enterUnderwater()` direto. O mapa usa `map-day`, `map-night` ou `map-underwater` conforme a hora e o reino, marca as áreas visitadas e mostra os anos percorridos.

O HUD tem um minimapa circular no canto inferior esquerdo (`Hud.updateMinimap`): norte fixo, carro no centro, raio de ~42 m, mesma textura do mapa. Some no touch e em telas pequenas.

## Veículo

`game/static/vehicle/default.glb` é gerado por `game/scripts/build-vehicle.mjs`: uma picape off-road die-cast genérica, sem marca de terceiros, com o emblema cromado da marca Timeline na grade (disco bipartido, "T" de linha do tempo e ponto carmim, a partir de `assets/logo/logo-light.svg`). A física fica em `PhysicsVehicle.js` e o visual em `VisualVehicle.js` (rodas, suspensão, luzes, pinturas de recompensa). Debaixo d'água, o mesmo veículo vira o submarino.

Controles: WASD ou setas para dirigir, Shift turbo, Espaço suspensão hidráulica (salto; ação `suspensions`), R reset, M mapa, L som, Esc menu. Também funcionam gamepad e joystick touch. O veículo não atravessa barreiras.
