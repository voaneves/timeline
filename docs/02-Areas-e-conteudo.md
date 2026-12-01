# Áreas e conteúdo

[← Início](Home.md)

## Onde mudar o quê

| Quero mudar… | Arquivo |
|---|---|
| Textos da interface (pt-BR e en) | `game/sources/data/i18n.js` (as duas línguas têm as mesmas 316 chaves; `data-i18n` no HTML) |
| Capítulos da carreira | `game/sources/data/timeline.js` + texturas geradas por `game/scripts/generate-career-textures.mjs` |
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
| Máquina do Tempo | `TimeMachineArea` | abre o repositório no GitHub |
| Parque das Paixões | `PassionParkArea` (nó `circuit`) + `ParkArcadeHud` | desafios, recordes e troféus do parque (`vn_park_records_v1`, `vn_park_trophies_v1`) |

As antigas áreas Boliche, Cookie, Cabine, Bastidores e Circuito (classes que nunca eram instanciadas) foram arquivadas em 2026-12-01.

Fora das áreas: `StuntPark.js` (rampas de sentido único com setas animadas, turbo pads e aros aéreos; em cada par, uma rampa é de decolagem e a outra de pouso; trilhos sólidos e uma catraca anulam o movimento contra as setas), `OceanPassage.js` (boia de mergulho na baía sudoeste) e o mundo subaquático (`World/Underwater/`: cápsulas de dados, circuito de 8 argolas, farol de retorno). O visual subaquático usa areia pálida com cáusticas em rede (voronoi com distorção por perlin e manchas de luz), feixes de sol finos, a superfície vista de baixo (só renderiza por baixo, para não cobrir a câmera de jogo), neve marinha (`MarineLife.setMarineSnow`) e névoa de profundidade definida em `WorldManager.enterUnderwater`.

## Respawns e mapa

Os pontos de respawn são os nós de `game/static/respawns/respawnsReferences.glb` (`respawn<Nome>`). Hoje: `landing` (padrão), `altar`, `bonfire`, `projects`, `lab`, `career`, `social`, `bridge`, `controls`, `onlyFans`, `circuit`, `timeMachine`, `achievements` e `test`. Sem nome, o player volta ao respawn mais próximo (`Respawns.getClosest`).

O mapa (`Map.js`, tecla M) tem 9 pins de área com teleporte (`achievements`, `altar`, `career`, `circuit`, `lab`, `landing`, `projects`, `social`, `timeMachine`) e pins especiais (stunts, mergulho, farol, cápsulas; `Map.js:159+`). O pin de mergulho chama `worldManager.enterUnderwater()` direto. Ele usa `map-day`, `map-night` ou `map-underwater` conforme a hora e o reino, e marca as áreas visitadas.

## Veículo

`game/static/vehicle/default.glb` é gerado por `game/scripts/build-vehicle.mjs`: uma picape off-road die-cast genérica, sem marca de terceiros, com o emblema cromado da marca Timeline na grade (disco bipartido, "T" de linha do tempo e ponto carmim, a partir de `assets/logo/logo-light.svg`). A física fica em `PhysicsVehicle.js` e o visual em `VisualVehicle.js` (rodas, suspensão, luzes, pinturas de recompensa). Debaixo d'água, o mesmo veículo vira o submarino.

Controles: WASD ou setas para dirigir, Shift turbo, Espaço suspensão hidráulica (salto; ação `suspensions`), R reset, M mapa, L som, Esc menu. Também funcionam gamepad e joystick touch. O veículo não atravessa barreiras.
