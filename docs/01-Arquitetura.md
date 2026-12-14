# Arquitetura

[← Início](Home.md)

## Visão geral

```
game/
├── sources/
│   ├── index.html, index.js      página e entrada do Vite (root: sources/)
│   ├── style/*.styl              CSS (Stylus) do HUD, menu, mapa, modais
│   ├── data/*.js                 conteúdo: carreira, projetos, fatos por ano, social, conquistas, i18n
│   └── Game/                     motor e mundo (~36 mil linhas)
│       ├── Game.js               singleton; cria e liga todos os módulos
│       ├── Physics/              Rapier: mundo, veículo, wireframe de debug
│       ├── Passes/cheapDOF.js    pós-processo de profundidade de campo
│       ├── Inputs/               teclado, gamepad, ponteiro, roda, joystick touch (Nipple)
│       └── World/                cenário, vegetação, áreas, subaquático
├── static/                       modelos, texturas, sons, fontes (servidos como estão)
└── scripts/                      ci/ (auditorias e servidor), assets/ (geradores), archive/ (patches já aplicados)
```

`Game` é um singleton (`Game.getInstance()`). Todo módulo pega o jogo assim e conversa com os outros por propriedades (`this.game.player`, `this.game.world.areas.social`) e por eventos (`Events.js`).

## Boot (`Game.js`)

A ordem importa: módulos posteriores leem os anteriores no construtor.

1. **Base**: `I18n` (primeiro), `Loading` (tela de carregamento), `Scene`, `Debug` (sempre criado; `#debug` o ativa), `ResourcesLoader`, `Quality`, `Server`, `Ticker`, `Quality.setAdaptive()` (que precisa do `Ticker`), `Time`, ciclos de dia e ano, `Inputs`, `Audio`, `Notifications`, `RayCursor`, `Viewport`, `Modals`, `Menu`.
2. **Renderer**: `Rendering.setRenderer()` cria o `WebGPURenderer` (cai para WebGL2 sozinho quando não há WebGPU). Se falhar, aparece o card de erro com "Tentar novamente".
3. **Recursos da intro** (carregados primeiro, mostrando o anel de loading): `Options`, `Respawns`, `View`, `Reveal`, ruídos, clima, vento, `Tracks`, luz, névoa, água, materiais, objetos, explosões e o `World` inicial.
4. **Recursos principais + Rapier WASM em paralelo**: depois vêm `Terrain`, `Physics`, `PhysicsWireframe`, `PhysicsVehicle`, `Zones`, `Player`, `ClosingManager`, `InteractivePoints`, `KonamiCode`, `Achievements`, `Tornado`, `Map`, `Title`, um `world.step(1)` inicial, `WorldManager`, `Hud` e `Overlay`.
5. **Tela de carregamento e reveal**: `Loading.js` controla a tela editorial em HTML (`.js-loading` no `index.html`, estilo em `style/loading.styl`): a arte-chave do jogo (`static/ui/loading/keyart*.webp`), a etapa por extenso, o percentual, o cronômetro, a barra e as dicas rotativas. Ao chegar a 100%, a arte se dissolve e o jogo já carregado aparece por trás; sobre ele ficam o botão "Clique para jogar" ("Toque para jogar" no touch), os controles básicos e o link da versão em texto. Clicar em qualquer lugar (menos no link) chama o `next()` do `Reveal` (o clique também libera o áudio). O rótulo 3D da intro fica oculto. Na primeira visita, uma notificação mostra como dirigir conforme o dispositivo. O fundo da revelação é um mapa topográfico escuro (`World/Grid.js`). Sem clicar, a intro também espera um clique ou tecla no círculo (`introStart`). Com `#skip` na URL, ela avança sozinha e 4× mais rápido. Quando a câmera chega, o rover dá um pulo e solta confete (`Reveal.celebrateArrival()`); o salto não conta como manobra e é omitido com `prefers-reduced-motion`. Os shaders não são pré-compilados: cada área compila na primeira vez em que aparece.

**Versão em texto** (`sources/texto.html`, `texto.js`): segunda entrada do Vite, sem Three.js nem Rapier. Monta trajetória, ano a ano, projetos e contato a partir dos mesmos arquivos de `sources/data/`. É ligada pela tela de carregamento, pelo convite e pelo cartão de falha do 3D. A detecção de idioma é compartilhada em `Game/utilities/lang.js`.

Em produção, `VITE_COMPRESSED_MODELS=1` (`game/.env.production`) faz o loader usar os `*-compressed.glb` (Draco).

## Loop por frame

`Ticker` usa `requestAnimationFrame`, publica `tick` e mantém `deltaAverage` (média dos últimos 30 frames). Há cerca de 60 assinaturas de `tick`, cada uma com uma prioridade numérica. As principais: Player 1 (entradas), PhysicsVehicle 2 (pré-física), Physics 3 (step), PhysicsVehicle 5 (pós-física), Player 6, View 7, VisualVehicle 8 e Rendering 998. Áreas fora do frustum pulam o `update()` (`World/Areas/Area.js`).

A física usa `timestep = deltaScaled` (2× o delta real; `Ticker.js`), e o veículo é um `DynamicRayCastVehicleController` com suspensão e escala própria (`PhysicsVehicle.SCALE`).

## Renderização

- **Qualidade** (`Quality.js`): nível 0 no desktop e 1 no mobile. `setAdaptive()` desce para o nível 1 se o FPS médio ficar abaixo de ~40 por 4 s (só desce; a troca manual nas Opções desliga o ajuste).
- **Pós-processo** (`Rendering.js`): bloom (3 mips) + `cheapDOF` no nível 0. O pixel ratio vai até 1,5 (`Viewport.js`).
- **Sombras**: luz direcional com mapa de 2048 no nível 0 e 512 no nível 1 (`Lighting.js`).
- **Vegetação**: grama world-locked em GPU (`Grass.js`, abre caminho sob o veículo), folhagem com dissolução por dithering em volta do carro, só do que está na frente dele (`seeThroughMultiplier`), flores, arbustos e árvores instanciados. Grama e folhagem compactam as instâncias na CPU pelo frustum da câmera (`utilities/ViewCulling.js`; a folhagem mantém uma margem para as sombras).
- **Instâncias**: `InstancedGroup` agrupa objetos repetidos com física (bancos, tijolos, cercas, lanternas, postes, caixas, pinos de boliche, cookies).

## Física e convenções de nomes no `.glb`

`Objects.js` cria corpos Rapier a partir dos nomes dos nós:

| Nome do nó | Efeito |
|---|---|
| contém `physical` | o nó vira objeto com física; `Dynamic` = dinâmico, `kinematicPositionBased` = cinemático, senão fixo |
| filho `cuboid*`, `ball*`, `tube*`, `hull*`, `trimesh*` | colisor com essa forma, usando a transformação do nó |
| `ref<Nome>[N]` ou `reference<Nome>[N]` | referência sem física, lida por `References.js` (`references.items.get('nome')`) |
| filho de primeiro nível do `areas.glb` com nome de área (8, listadas em `data/areas.js`; o nó `lab` que sobrou no glb não é instanciado) | instancia a classe da área (`World/Areas/Areas.js`; `circuit` → `PassionParkArea`) |

O veículo **não atravessa barreiras**: colisões com cercas, rampas e árvores param o carro, por design.

## Mundos: superfície e subaquático

`WorldManager.js` alterna o reino ativo. `enterUnderwater()` é disparado pela boia em `OceanPassage.js` (baía sudoeste) e pelo pin de mergulho do mapa (`Map.js:181`). `exitUnderwater(respawn?)` volta pelo farol, pelo menu ou pelo mapa. O reino inativo fica com corpos desabilitados e grupos invisíveis, e o evento `realmChange` avisa HUD, mapa e áudio (que aplica um lowpass ~650 Hz debaixo d'água). O conteúdo subaquático fica em `World/Underwater/`: `UnderwaterWorld` (terreno, cáusticas, raios de sol, cápsulas, circuito de 8 argolas, Jardim de Corais, trilha luminosa e Abismo), `KelpForest` e `MarineLife`. A altura do fundo vem de `sources/data/underwaterLayout.js` (`seabedHeight`: o fundo desce para o norte e afunda no Abismo das Ruínas). O `KelpForest` repete essa fórmula em TSL; mude os dois juntos. Como o fundo passa de −1,5 m, o reset de objetos que "caíram do mundo" (`Objects.js`) usa, submerso, o fundo do mar menos 3 m em vez de `water.depthElevation`.

## Persistência (localStorage)

Todo acesso passa por `utilities/storage.js` (`storageGet`/`storageSet` com try/catch, para navegação privada e cota cheia); nenhum módulo usa `localStorage` direto.

| Chave | Conteúdo |
|---|---|
| `achievements`, `achievementsReward`, `achievementsTimeStart/End` | progresso das conquistas e recompensa (pintura) escolhida |
| `distanceDriven`, `timePlayed`, `uuid`, `countryCode`, `soundToggle` | estatísticas, identificação local, som |
| `vn_lang` | idioma (`pt-BR` padrão, `en`) |
| `vn_timeline_chapters_v1` | capítulos da carreira já vistos |
| `vn_timeline_years_v1` | anos da estrada-anel já percorridos (marcos acesos) |
| `vn_uw_circuit_v1` | recordes do circuito subaquático |
| `vn_park_records_v1`, `vn_park_trophies_v1` | Parque das Paixões |
| `vn_altar_count_v1` | oferendas no Santuário |
| `controlsHint` | dica de controles já mostrada (`Reveal.js`) |
| `ignition` | ignição da estrada do tempo já vista (`World/TimelineIgnition.js`) |

Conquistas salvas cujo id não existe mais são ignoradas (`Achievements.js`, `if(group)`), então remover uma conquista é seguro.

## Raiz do repositório

O site é inteiro o build de `game/` (`index.html` e `texto.html`). A raiz do repositório guarda só documentação, licenças, a arte do README (`assets/`) e a configuração do CI.
