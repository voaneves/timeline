# Plano de melhorias v2

[← Início](Home.md)

Revisão completa de **2026-12-10** (commit base `b24c75d`), consolidando três frentes independentes e deduplicadas:

- **Visual / UX ao vivo** no Chrome com WebGPU (`1440×900`, portrait `390×844` na tela inicial e `texto.html`), dirigindo, teleportando por todas as áreas da superfície e do mundo subaquático, trocando idioma/qualidade e navegando só por teclado.
- **Código** em toda a base (`143` arquivos JS / `37.755` linhas em `game/sources/`), cobrindo arquitetura, acoplamento, correção, performance, testes, tooling e deriva documental.
- **Adversarial** (segurança web, supply chain/CI, higiene do `dist/`, modos de falha de GPU/WASM/rede/storage, abuso de lógica e acessibilidade como modo de falha).

Relação com o plano anterior (`plan-improvement.md`, 2026-12-01 — finalizado e removido em 2026-12-11): itens concluídos no plano anterior não são reabertos aqui, salvo onde foi constatada **regressão ou conclusão parcial com evidência** (ex.: item `2.11` de `View.js` e botão residual de `1.1` em `index.html`).

Esforço estimado por item: **P** (horas), **M** (1 dia), **G** (vários dias).

---

## 1. Linha de base medida (2026-12-10)

### 1.1 Código e arquitetura (`game/sources/`, excluindo `pode_apagar/`)

| Medida | Valor |
|---|---|
| Arquivos e volume JS | **143 arquivos JS**, **37.755 linhas** (`35.765` em `sources/Game/`) |
| Maiores arquivos (top god classes) | `PassionParkArea.js` (**2.454** L), `ProjectsArea.js` (**1.606** L), `UnderwaterWorld.js` (**1.192** L), `VisualVehicle.js` (**1.091** L), `Map.js` (**909** L), `Audio.js` (**888** L), `PhysicsVehicle.js` (**822** L), `CareerArea.js` (**813** L), `data/i18n.js` (**812** L), `Player.js` (**806** L), `View.js` (**796** L), `PersonalProps.js` (**716** L — morto), `InteractivePoints.js` (**705** L), `Hud.js` (**688** L), `Achievements.js` (**657** L) |
| Assinaturas de `tick` | **58** call sites estáticos (65–66 callbacks ativos em regime; até ~70 na abertura) |
| Acoplamento `Game.getInstance()` | **93** chamadas em **91** arquivos (componente fortemente conexa circular de **101 arquivos**) |
| Acessos diretos a `localStorage` | **16** no total: **3** em `utilities/storage.js` + **13** diretos em 9 arquivos (todos em `try/catch`, porém fora do fallback em memória de `storage.js`) |
| Alocações `new THREE.*` / `.clone()` em `update*()` | **53** call sites em **16** arquivos (~25–35+ alocações/frame no caminho quente + 8 arrays/frame em `Area.js` + 1 Promise/frame em `Rendering.js`) |

### 1.2 Build, bundle e testes (`game/`)

| Medida | Valor |
|---|---|
| `npm run build` | **2,10 s** (`dist/index.html` 76,32 kB, `dist/texto.html` 0,88 kB) |
| `index` (js / css) | **229,3 kB** gzip (teto 255) / **19,6 kB** gzip (teto 22) |
| `three.webgpu` / `three.core` | **198,3 kB** gzip (teto 220) / **98,4 kB** gzip (teto 112) |
| `rapier` (WASM) / `texto` (js) | **1.149,1 kB** gzip (teto 1265) / **0,9 kB** gzip (teto 3) |
| `dist` total / sem músicas | **32,1 MB** (teto 34) / **14,0 MB** (teto 15,5) — `sounds/` 20,96 MB, `assets/` 7,67 MB |
| Assets e auditoria | **23/23** GLBs comprimidos, **0** KTX2, **197** URLs checadas sem faltas, **0** source maps (`.map`), **0** vulnerabilidades em `npm audit --omit=dev` |
| Testes e lint | **10/10** testes unitários (`node --test`, 81 ms); **2** specs Playwright (`game.spec.js`, `text.spec.js`); **0** linter / typecheck |

### 1.3 Runtime ao vivo (Chrome WebGPU `1440×900`, DPR 1, Qualidade Alta)

| Medida | Valor |
|---|---|
| Tempo de carga (localhost, contexto limpo) | Barra a 100% em **~4–5 s** (`~5,3 s` `performance.now()`); tela interativa em **~6–10 s** (reloads ~3–4 s) |
| FPS e frame time | **60 FPS** travado (`16–17 ms`, 0 engasgos em direção contínua); **59 FPS** com **1 hitch de 66,8 ms** no primeiro boost/warm-up |
| Console (`index.html`) | **0** erros JS; 1 aviso benigno do Chromium Windows (`powerPreference` ignorado em `requestAdapter()`) |
| Console (`texto.html`) | **1 erro 404** (`GET /favicon.ico` 404 Not Found) |

### 1.4 Pontos fortes a preservar

- Direção de arte low-poly coerente e fluida a 60 FPS no WebGPU, com ciclo dia/noite e clima vivos.
- Reino subaquático de destaque: submarino amarelo, cáusticas na areia, águas-vivas, argolas, mapa batimétrico limpo, medidor de profundidade e botão `↑ SUPERFÍCIE`.
- Menu "Expedition OS" e modal de Contato com alto contraste, foco em ciano (`rgb(104, 225, 253)`), navegação por `Q`/`E` e bom layout em duas colunas.
- Oficina 3D e circuito da linha do tempo na Carreira como peças centrais memoráveis do portfólio.
- Paridade de `data/i18n.js` (`370/370` chaves e placeholders sem faltas), zero DOM XSS em produção, links externos com `noopener noreferrer`, zero analytics/geo-IP e CI principal com ações pinadas por SHA.

---

## 2. Onda 0 (P0) — Bloqueadores de robustez, acessibilidade e UX crítica

| ID | Problema | Evidência | Por que importa | Correção concreta | Esf. | Verificação |
|---|---|---|---|---|---|---|
| **P0-1** | ✅ **Feito em 2026-12-11:** removidos `keydown` `preventDefault()` dos gatilhos do HUD (`Menu.js`, `Map.js`) com blur pós-clique (`Hud.js`, `WorldManager.js`); `inert` em `Menu`/`Modals`/abas inativas/`ParkArcadeHud`/`TimelineIgnition`/irmãos de `.game` via `utilities/overlayA11y.js`; focus trap no `Menu` e foco inicial no item ativo; pilha única de `Escape` (`ClosingManager.js`, `Keyboard.js`, `Inputs.js`, `TimelineIgnition.js`) — **Armadilha de foco no teclado (HUD) + foco vazando para overlays ocultos + pilha de `Escape`** | `Menu.js:71-74,88-91`, `Map.js:836-839` (`keydown` com `event.preventDefault()` irrestrito em `<button>`); no Chrome, `Tab` no convite escapa para `.park-exit-btn` (`18×6`) e `.park-res-btn`; Menu fechado expõe ~300 nós; `Esc` no Agro dispara handlers múltiplos | Quem navega só por teclado fica preso nos botões de Menu/Mapa/Som (WCAG 2.1.2) e leitores de tela percorrem botões invisíveis atrás de modais e da abertura | Remover `keydown` `preventDefault()` irrestrito (se precisar evitar `Space` pós-clique de mouse, usar `element.blur()` no `click`); aplicar `inert` em todos os overlays fechados (Menu, Park HUD/Results, modais, `.game` atrás do convite/abertura); mover foco para dentro do Menu ao abrir; centralizar `Escape` em pilha única (`minigame → modal → menu`) com `stopImmediatePropagation()` | M | Teste manual e Playwright só com `Tab`/`Shift+Tab`/`Enter`/`Esc`: foco nunca fica preso, nunca cai em elemento oculto e `Esc` fecha apenas a camada do topo |
| **P0-2** | ✅ **Feito em 2026-12-11:** `renderer.onDeviceLost`, `webglcontextlost`/`webglcontextrestored`, `render()` síncrono com `try/catch` (pausa após 5 falhas seguidas) e card de recuperação com link para `./texto.html` (`Rendering.js`, `Game.js`) — **Sem tratamento de WebGPU `device.lost` / WebGL `webglcontextlost` e 60/s unhandled rejections no render** | `Rendering.js:37-72,240-253` (sem `webglcontextlost`/`webglcontextrestored`, sem `renderer.onDeviceLost`, `async render()` sem `try/catch`) | Em troca de aba no iOS/Android, reset de driver ou baixa memória, a tela congela preta e emite 60 rejeições não tratadas por segundo sem link para `texto.html` | Registrar `webglcontextlost` (`preventDefault()`, pausar loop e mostrar aviso/recuperação com link para `./texto.html`), `webglcontextrestored` e `renderer.onDeviceLost`; tirar `async` de `render()` e envolver em `try/catch` com parada após N falhas seguidas | M | Simular `WEBGL_lose_context` no Chrome DevTools: loop para limpo, 0 enxurrada de erros e card de recuperação visível |
| **P0-3** | ✅ **Feito em 2026-12-11:** piso `>= 1` e `ratio ∈ [0.35, 4]` em `Viewport.js`; `ratioOverflow <= 3` e guarda de `optimalArea.radius` em `View.js`; teto `size <= 260` e `subdivisions = Math.round(size / cellSize)` unificados em `Floor.js` — **Resize extremo ou altura 0 causa OOM em `Floor.js` e `NaN` em `Viewport`/`View`** | `Viewport.js:19-21` (sem piso em `width`/`height` → `0/0 = NaN`); `View.js:30,219` (`ratioOverflow` sem teto); `Floor.js:96-108` (`PlaneGeometry(size, size, size, size)` sem `/ 1.5` e sem teto — `20×900` gera `ratioOverflow ≈ 79`) | Redimensionar a janela para uma faixa estreita pode travar ou derrubar a aba por falta de memória/RAM de GPU; resize comum já salta 2,25× nos vértices do piso | Clampar `width`/`height >= 1` e `ratio ∈ [0.35, 4]` em `Viewport.js`; limitar `ratioOverflow <= 3` em `View.js`; limitar `size <= 260` e usar `subdivisions = Math.round(this.size / this.cellSize)` em `Floor.js` | P | Redimensionar para `20×900` e `1440×1` aguardando `throttleChange` (> 400 ms): zero `NaN`, zero pico de memória |
| **P0-4** | ✅ **Feito em 2026-12-11:** `Overlay.js` com `interruptActive`/`onInterrupt`; `WorldManager.transitioning` bloqueia `Menu.open`, `Modals.open`, `Map` e `Player.respawn`; fechamento síncrono/fallback de 450 ms e cancelamento de rAFs pendentes em `Modals.js` e `Menu.js` — **Corridas de estado: `Overlay` (`overwrite: true`) trava `WorldManager.transitioning` + deadlock em `Modals`/`Menu`** | `Overlay.js:119-135` (`overwrite: true`); `Map.js:378-383` (reabre filtro `'wandering'` durante o fade do mergulho); `Modals.js:209-252` e `Menu.js:436-467` (`close()` antes dos 2 rAFs trava `state = CLOSING` esperando `transitionend`) | Abrir o mapa durante o fade de mergulho e clicar outra área cancela o `onComplete` de `enterUnderwater()`, travando `transitioning = true` para sempre; abrir e fechar modal rápido trava a UI | Bloquear `Menu.open()`, `Modals.open()` e `Player.respawn()` enquanto `worldManager.transitioning`; adicionar `onInterrupt`/timeout em `Overlay`; cancelar rAFs pendentes e completar fechamento síncrono/fallback (~400 ms) em `Modals` e `Menu` | P | Abrir `M` → mergulhar → spamar `M`/área e abrir/fechar modais em < 16 ms: nenhum estado fica preso |
| **P0-5** | ✅ **Feito em 2026-12-11:** `ResourcesLoader.js` trata `_files.length === 0`, rejeita `Error` com caminho exato, adiciona watchdog de estagnação (`onStall` → `Loading.showSlowNetworkHint()`) e timeout de lote; `Game.handleFatalError` para `setAnimationLoop(null)` e remove `Loading` imediatamente — **Erro de carregamento opaco (`ResourcesLoader`), sem timeout e loop de render ativo atrás do erro fatal** | `ResourcesLoader.js:94-98,123` (recebe `ErrorEvent` em vez de `_file`, logando `undefined` e travando com `_files = []`; zero timeout); `Game.js:73-80,195` (não para `setAnimationLoop` nem `Loading` no `handleFatalError`) | Em 3G travado ou 404 de `.glb`, o visitante não sabe o que falhou, pode ficar preso para sempre sem botão para `texto.html`, e a GPU segue renderizando atrás do card de erro | Passar `(err) => error(_file, err)` rejeitando `Error` com o caminho; tratar `_files.length === 0`; adicionar watchdog de estagnação (ex. 25 s sem progresso → destacar `./texto.html`) e timeout de lote; chamar `setAnimationLoop(null)` e `loading?.hide()` em `handleFatalError()` | P | Bloquear um `.glb` com 404 e depois simular rede travada: log mostra o arquivo exato, loop para e `texto.html` aparece como saída |
| **P0-6** | ✅ **Feito em 2026-12-11:** `Menu.js` dispara `replayIgnition({ interactive: true })` no evento `closed`, `Reveal.js` sai do subaquático via `exitUnderwater(..., cb)` e exibe toast explicativo em `prefers-reduced-motion` ou minijogo ativo (`menu.styl` mantém botão acessível) — **"Rever a abertura" no Menu falha silenciosamente** | Reproduzido ao vivo no Chrome WebGPU; `Menu.js:123-127` agenda `gsap.delayedCall(0.8, ...)` (0,4 s reais com `timeScale = 2`, antes da transição do menu acabar) e `Reveal.js:79-97` retorna em silêncio quando `busy` ou `prefers-reduced-motion` | O CTA principal na aba Início fecha o menu e não faz nada para o visitante | Disparar `replayIgnition` no callback de fim de fechamento do `Menu` (sem corrida de tempo), sair do subaquático automaticamente se `isUnderwater`, e exibir toast explicativo quando bloqueado por `prefers-reduced-motion` ou minijogo ativo | P | Clicar em "Rever a abertura" na superfície e no subaquático: o voo começa nas duas condições; com movimento reduzido, mostra aviso |
| **P0-7** | ✅ **Feito em 2026-12-11:** parênteses no `\|\|` de `Area.js:60`; listener de qualidade movido para o construtor de `Ligthing.js` com `shadow.map?.dispose()` / `needsUpdate = true` e `+ this.near` restaurado no resize — **Precedência de operadores em `Area.js` (`preventFrustum`) + leak de listener e shadow map não redimensionado em `Ligthing.js`** | `Area.js:57-64` (`&&` antes de `||` sem parênteses); `Ligthing.js:40,50,150-170` (`updateShadow()` registra listener de qualidade a cada resize, omite `+ this.near` e não recria `shadow.map`) | `preventFrustum === false` burla a guarda de `object.visual` (risco de `TypeError`) e de objetos fixos; `Ligthing` acumula listeners no resize e não redimensiona o target de sombra ao trocar qualidade | Envolver o último `\|\|` de `Area.js:60` em parênteses; mover `quality.events.on('change')` para o construtor de `Ligthing.js`, restaurar `+ this.near` na linha 50 e fazer `shadow.map?.dispose(); shadow.map = null; shadow.needsUpdate = true` | P | Redimensionar 10× e alternar qualidade no `#debug`: 1 listener registrado e `shadow.mapSize` efetivamente atualizado |
| **P0-8** | ✅ **Feito em 2026-12-11:** coordenadas planas e `yaw` atualizados em `respawnsReferences.glb` (+ `-compressed.glb` e `build-map-phase5.mjs`) para `respawnSocial`, `respawnAltar`, `respawnAchievements`, `respawnBridge` e `respawnCircuit`; altura de queda reduzida para `2.2` em `Respawns.js`; spawns explícitos nos 5 distritos em `Map.js` (com `exitUnderwater` encadeado) — **Spawns quebrados no teleporte e no `R` (Business, Santuário, Social, Parque das Paixões, Conquistas, Pontes)** | Sessão Chrome WebGPU: Business spawna o rover entalado na vertical entre blocos e prédio; Santuário encara o anel/árvore; Social nasce a ~1 m do obelisco; Parque das Paixões encosta no pilar da Academia; Conquistas escorrega da praia para o mar; `R` na água coloca a `000°` de frente para o guarda-corpo da ponte | Ao usar o mapa ou `R` para se destravar, o visitante já aparece preso ou com a composição obstruída | Ajustar coordenadas e `yaw` dos nós em `respawnsReferences.glb` / `build-map-phase5.mjs` e revisar escolha/orientação do respawn mais próximo (`Respawns.js`/`Player.js`) para piso plano, livre e virado para o ponto interativo | M | Teleportar para cada pin do mapa + apertar `R` da água: todos os destinos nascem livres e enquadrando o ponto interativo |

---

## 3. Onda 1 (P1) — UX visual, localização, conteúdo, inputs e integridade

### 3.1 Mapa, conteúdo e localização

| ID | Problema | Evidência | Por que importa | Correção concreta | Esf. |
|---|---|---|---|---|---|
| **P1-1** | ✅ **Feito em 2026-12-11:** adicionada ancora `.is-label-left`, âncoras iniciais sem colisão no Parque/Sudoeste, até 12 passes no `layoutLabels()` com ouvinte `i18n` único e legenda alinhada por forma (losangos para áreas/acrobacias/capítulos/subaquático, círculo para distritos, círculo vermelho `2026 (Agora)` + `Capítulo` em `index.html`, `Map.js` e `style/map.styl`) — **Mapa da superfície com pins/rótulos sobrepostos e legenda inconsistente** | Captura do Mapa (`1440×900`): `AGRO`/`TEST TRACK`/`TECH`/`STUNT ARENA`/`BUSINESS` e `LANDING`/`1994` colidem; legenda usa círculos vs losangos no mapa; pin azul `EDUCATION` e círculo vermelho ao lado de `TIME MACHINE` não estão na legenda (`Map.js`, `style/map.styl`) | Recrutadores/visitantes não conseguem distinguir qual marcador abre cada distrito | Definir âncoras de rótulo por pin (topo/base/esquerda/direita) sem colisão, alinhar ícones da legenda com as formas reais do mapa e documentar/padronizar o pin azul e o marcador vermelho | M |
| **P1-2** | ✅ **Feito em 2026-12-11:** criado monumento 3D `World/FormationLandmark.js` em `(-47, 29)` com 3 estelas, placa bilíngue dinâmica, ponto interativo (`prompt.formation`), modal acessível `.modal.formation` em `index.html`/`modals.styl` com CTA para a Carreira, teleporte frontal em `Map.js` e POI/setor dedicados no `Hud.js` — **Pin "Formação / Education" leva a curva vazia sem marco** | Teleporte `EDUCATION` cai na curva `1999–2004` com HUD `ILHA COSTEIRA`, contagem parada em `6/8` e bússola apontando para `PASSAGEM SUBAQUÁTICA · 34m` | Um pin destacado no mapa cria expectativa de conteúdo dedicado; cair num trecho vazio passa sensação de obra inacabada | Decisão de produto: construir marco + painel interativo de Formação (UNICAMP, IBM Data Science, pós) com conquista/contagem, ou remover/renomear o pin | M |
| **P1-3** | ✅ **Feito em 2026-12-11:** `data-i18n-aria` nos botões vivos de HUD/Menu em `index.html`, badge solar do `Menu.js` sincronizado via `Hud.getCycleLabel()`, nomes de músicas em `Audio.js`, tradução integral de `ParkArcadeHud.js` e dos 5 minijogos em `PassionParkArea.js`, `pick()` + deduplicação em `data/projects.js`/`texto.js`/`ProjectsArea.js` e placas 3D bilíngues em `CareerArea.js`/`data/timeline.js` — **Vazamentos de localização PT-BR / EN (HUD, 3D, `aria-label` e `texto.html`)** | Modo EN: HUD do Agro mistura `"COLHEITA TURBO"`, `"TIME"`, `"PONTOS"`, `"COMBO"`, `"BEST"` e instruções em PT (`ParkArcadeHud.js:198`, `PassionParkArea.js`); placas 3D da Carreira (`DAMÁSIO & DADOS`, `UNICAMP`, `COCA-COLA FEMSA`) e Oficina (`CÓDIGO ABERTO`, `Contraste WCAG · APCA`) ficam em PT; `index.html:123-346` tem 15 `aria-label` estáticos em PT; `Audio.js:160-168` fixa nomes de músicas; `texto.html` em EN mostra `"GitHub · GitHub · Open Source · Portfólio"` (`texto.js:90-95`); modo PT-BR mantém `🌙 NIGHT` no cartão do Menu (`Menu.js`) | Visitantes internacionais (e leitores de tela em inglês) veem interface e placas principais misturando dois idiomas | Adicionar `data-i18n-aria` nos 14 elementos vivos (removendo o `behindTheScene` morto), localizar HUD do Park, badge dia/noite do Menu e títulos de músicas; corrigir `texto.js` / `data/projects.js` para usar `pick()` nos atributos e tirar `"GitHub"` duplicado; trocar ou gerar variantes EN das texturas/placas 3D | M |

### 3.2 Inputs, persistência, física, áudio e barramento de eventos

| ID | Problema | Evidência | Por que importa | Correção concreta | Esf. |
|---|---|---|---|---|---|
| **P1-4** | ✅ **Feito em 2026-12-11:** `Math.hypot(dX, dY)`, guarda `baseDistance > 1` e `touchcancel` em `Pointer.js`; verificação de `null` em `intersectPlane` no `Nipple.js`; `try/catch` em `navigator.getGamepads()`, fallback `?? 0` nos eixos e `resetAllInputs()` ao desconectar controle no `Gamepad.js` — **Bugs em multi-touch (`Pointer.js`/`Nipple.js`) e Gamepad (`Gamepad.js`)** | `Pointer.js:146,162` (`Math.sqrt(dX * dX, dY * dY)` — vírgula em vez de `+` ignora `dY` e gera `NaN` na pinça vertical); falta `touchcancel` em `Pointer.js:62-120`; `Nipple.js:167` ignora retorno `null` de `intersectPlane`; `Gamepad.js:184-188,244-253` mantém botões/eixos presos ao desconectar, não protege `getGamepads()` contra `SecurityError` e gera `NaN` em controles com < 4 eixos | Pinça vertical no celular quebra o zoom com `NaN`; gesto interrompido pelo SO trava o joystick; desconectar o controle deixa o carro acelerando sozinho | Usar `Math.hypot(dX, dY)` e guardar `baseDistance > 1` em `Pointer.js`; adicionar `touchcancel`; checar retorno de `intersectPlane` em `Nipple.js`; envolver `getGamepads()` em `try/catch`, soltar botões/eixos quando `gamepad === null` e usar `?? 0` nos eixos | P |
| **P1-5** | ✅ **Feito em 2026-12-11:** validação de JSON/finitude e migração de todo acesso direto a `localStorage` para `utilities/storage.js` (`ParkArcadeHud`, `Hud`, `Map`, `Menu`, `VisualVehicle`, `I18n`, `lang`, `texto`, `AltarArea`, `Player`, `Achievements`); `timePlayed` em batch 20 s + `blur`/`pagehide`; fix `world.rain` em `Achievements.js`; guardas de nulo/zero/`dt` e damping exponencial em `Physics`, `View`, `Ticker`, `VisualVehicle`, `Player`; `Audio.js` (`playRandomNext`, `song.loaded`, `surfaceOnly` subaquático e `pausedByBlur`); `Events.js` com cópia segura e mapa ordenado — **Integridade de persistência, física, áudio e `Events.js`** | `ParkArcadeHud.js:27` (`JSON.parse("null")` → `TypeError`); `Player.js:378,515,519,592` (`NaN` permanente em `distanceDriven`/`timePlayed`, `setInterval` gravando `localStorage` a cada 1 s mesmo em aba oculta, `die()` `delayedCall` sem cancelamento); `Achievements.js:76-78,103,112,332-346,635` (sem validação numérica e bug `world.rainLines` → `world.rain` que impede re-ganhar `weatherRain` após reset); 9 callers diretos fora de `storage.js`; `Physics.js:299-315` (sem guarda de `collider`/`body` nulo nem `mass1 + mass2 <= 0`); `View.js:687` (`delta === 0` → câmera `NaN`) e `Ticker.js:31` (sem `Math.max(0, ...)`); `VisualVehicle.js:916-918` e `Player.js:157` (roda sem `dt` e damping linear `> 1` a 30 FPS); `Audio.js:61,178,209,306-478,694-711` (`playRandomNext` quebra com 1 item, `song.loaded` nunca vira `true`, bichos/vento de terra tocam debaixo d'água, corrida `blur`/`focus`); `Events.js:29-60` (`splice` durante `trigger()` pula o listener seguinte) | Save corrompido quebra o minijogo ou envenena o HUD com `NaN`; conquista da chuva fica quebrada após reset; 30 FPS oscila e 120 Hz gira roda 2× rápido; remover listener no `tick` pula o vizinho | Validar shapes de JSON e usar `Number.isFinite` em `ParkArcadeHud`, `Player` e `Achievements`; migrar `localStorage` direto para `storage.js`; batch de `timePlayed` a cada 15–30 s + `pagehide`; cancelar `dieDelay` no `respawn()`; corrigir `world.rain` em `Achievements.js:635`; guardar `Physics`, `View.js` e `Ticker.js` contra `0`/nulos; usar `dt` e `1 - Math.exp(-dt * k)` em roda/damping; corrigir `Audio.js` e usar cópia segura + lista ordenada em `Events.js` | M |

### 3.3 Correções visuais, gameplay e `texto.html`

| ID | Problema | Evidência | Por que importa | Correção concreta | Esf. |
|---|---|---|---|---|---|
| **P1-6** | ✅ **Feito em 2026-12-11:** cabeçalho sutil `.loading-ready-brand` + raio de revelação inicial ampliado para `8.5` (`Reveal.js`); CRT TV da Máquina do Tempo desespelhada (`uv().x.oneMinus()`); barra de profundidade em `-25m+` (`Hud.js`) + foco vertical no Abismo (`View.js`); atalhos unificados (`E / Enter`, `Pular`); dither de copa (`Foliage.js`) e halo de refração (`WaterSurface.js`) suavizados + toast `"Pressione R"` após 3 s na água e barreira oceânica `r > 140` (`Player.js`) — **Correções visuais e de jogabilidade de alto retorno** | (a) Convite corta `"VICTOR NEVES"` em `"VIC"` e perde o título após 100%; (b) TV CRT da Máquina do Tempo renderiza `"Timeline 3D"` espelhado; (c) Abismo marca `Profundidade: -21.0m` no card e `-16.0m` travado na barra, com submarino colado na borda inferior; (d) Dicas divergem (`E` vs `Enter`, `Suspensão` vs `Pular`, `Ctrl/B` vs `CTRL`); (e) Dither de Bayer muito grosseiro nas copas e halo vermelho ruidoso na água sem aviso de `R` quando preso no mar; (f) Sem contenção horizontal na superfície (`Floor.js:185-203` segue o carro até `x = 100.000+`) | Impacta a primeira impressão, a leitura das placas heroicas, a consistência do HUD subaquático e impede fuga infinita no oceano | Manter cabeçalho sutil no convite e reenquadrar foco da luz; desespelhar textura/UV da TV (`repeat.x = -1; offset.x = 1`); estender escala da barra de profundidade para `-25 m+` e centralizar câmera no Abismo; unificar copy dos atalhos (`E / Enter`, `Pular`); suavizar dither / limpar linha de visão dos spawns + corrigir máscara de refração da água e mostrar `"Pressione R para voltar à estrada"` após 3 s no mar; adicionar barreira suave ou respawn automático em `r > 140` (após conquista `sea` em `r > 120`) | M |
| **P1-7** | **`texto.html` fora do padrão `@voaneves/brand`, com 404 de favicon e lacunas para recrutadores / ATS** | `texto.css:1-118` usa tema alheio à marca (`#07182a`/`#68e1fd`/`#34cfc4`/`Nunito`, `:root { color-scheme: dark; }` tornando o teste em tema claro de `e2e/text.spec.js` um falso positivo), já tem `@media print` básico mas sem layout editorial; `texto.html` entrega `<main>` vazio até o JS rodar e sem `<link rel="icon">` para `static/favicons/*` (`GET /favicon.ico` 404); `data/projects.js` não tem resumo bilíngue e gera `"GitHub · GitHub · Open Source · Portfólio"` | A versão texto é a porta de entrada de recrutadores, leitores de tela e quem tem falha de 3D; destoar da identidade `@voaneves/brand` e depender de JS fere credibilidade e indexação ATS | Executar a especificação completa da **Seção 4** (consumir `@voaneves/brand`, light/dark reais com `light-dark()`, pré-render em build, cronologia reversa `2026 → 1994`, favicons locais e gates de contraste/Lighthouse) | G |

---

## 4. Frente dedicada (P1) — `texto.html` no padrão `@voaneves/brand` (referência técnica em web design)

O objetivo desta frente é transformar `game/sources/texto.html`, `texto.css` e `texto.js` de um fallback improvisado em uma página editorial de referência técnica em web design, 100% aderente ao sistema [`@voaneves/brand`](https://github.com/voaneves/brand) (`v1.0.0`) e às práticas de **Modern Web Guidance**.

### 4.1 Diagnóstico do desvio atual vs `@voaneves/brand` (`v1.0.0`)

| Dimensão | Estado atual (`texto.*`) | Padrão `@voaneves/brand` + alvo técnico |
|---|---|---|
| **Paleta e `color-scheme`** | Fundo `#07182a`, acentos `#68e1fd` / `#34cfc4`, foco `#ffd166`; `:root { color-scheme: dark; }` (`texto.css:1-12`) — faz o teste `light` de `e2e/text.spec.js:14-31` ser falso positivo | **Tinta** (`#0a0a0a`), **Creme** (`#f4ead4` / `#e8dec5`), **Sinal** (`#f50000` / `#ff3838`) e **Sinal Ink** (`#b80000` / `#ff5a5a`) via `light-dark()` + tema claro/escuro reais |
| **Tipografia e escala** | `font: 17px/1.6 Nunito` (`Nunito` nem sequer é carregada em `texto.html`); medidas fixas em `px` | **Fraunces** (display/títulos, `opsz` + `WONK 1` itálico), **Schibsted Grotesk** (texto/UI) e **JetBrains Mono** (rótulos, datas tabulares, wordmark) em `rem` + `clamp()` (`<= 60 KB` combinados no preload WOFF2) |
| **Identidade e componentes** | Nenhum uso da marca Concept B, wordmark `VOANEVES.`, `.vn-timeline-item`, `.vn-work-row`, `.vn-btn`, `.vn-skip-link` ou `.vn-footer` | Camadas CSS `@voaneves/brand/css/{tokens,fonts,base,components}.css` + marcas SVG oficiais (`standard` no claro / `-reverse` no escuro) e onda `motifs/timeline_wave.svg` |
| **Entrega e resiliência** | `<main class="js-content"></main>` vazio; sem JS mostra apenas `<noscript>` genérico | **Pré-renderizado em build** no `dist/texto.html` (LCP imediato, 100% legível por ATS/crawlers sem JS); `texto.js` (`<= 3 kB` gzip) apenas para troca instantânea de idioma/tema |
| **Conteúdo e favicons** | Ordem `1994 → 2026`, duplicação Carreira/Ano a ano, `"GitHub · GitHub · Open Source · Portfólio"`, sem resumo de projetos, `GET /favicon.ico` 404 | Cronologia reversa (`2026 → 1994`), resumo de 1 linha bilíngue por projeto em `data/projects.js`, bloco de perfil/stack/formação em 15 s e links para `static/favicons/*` |

### 4.2 Contrato de marca (`@voaneves/brand`)

- **Consumo e cascata CSS**: importar `@voaneves/brand` via tarball vendored (`game/vendor/voaneves-brand-1.0.0.tgz`, mesmo padrão de produção do `voaneves/site`) ou pacote npm, respeitando a ordem de camadas:
  `@layer vn.reset, vn.tokens, vn.base, vn.type, vn.components, vn.utilities, page;`
  Zero hexadecimais hardcoded nos estilos da página: referenciar exclusivamente custom properties `--vn-*`.
- **Regra rígida de contraste (validada em CI por `dtcg-contrast`)**:
  - **Texto sobre Sinal (`#f50000` / `#ff3838`) é SEMPRE Tinta (`#0a0a0a`, CR `4.60`)** — branco ou Creme sobre Sinal ficam abaixo de `4.5:1` (`4.30`) e são proibidos.
  - Sinal sobre Creme só é permitido para texto grande (`>= 24 px`) ou preenchimentos/bordas (`3.60 >= 3.0`).
  - Texto vermelho pequeno, links e metadados usam exclusivamente `--vn-signal-ink` (`#b80000` no claro, `5.78`; `#ff5a5a` no escuro, `5.54–6.02`).
- **Logo, voz e licenciamento**:
  - Marca **Concept B (Sinal)** com `0.25D` de área de respiro (`>= 24 px` editorial), variante padrão no claro e `-reverse` no escuro, sem sombras, contornos ou recoloração; wordmark **`VOANEVES.`** em JetBrains Mono Bold com ponto final em Sinal (sem `®`/`™`).
  - Tom editorial direto, concreto e sem superlativos ou exclamações na UI, preservando a linha fixa *"Engenheiro mecânico que virou designer e desenvolvedor."* e respeitando `LICENSES.md` (código MIT, fontes SIL OFL 1.1, marcas e motifs com todos os direitos reservados).

### 4.3 Arquitetura editorial, semântica e padrões web modernos

1. **Skip link e `.vn-navbar` enxuta**:
   - Primeiro elemento focável: `.vn-skip-link` apontando para `#conteudo`.
   - Barra limpa com wordmark `VOANEVES.` (e link discreto `./` para o mundo 3D), âncoras curtas (`Trajetória`, `Projetos`, `Contato`), seletor `PT / EN` e alternância compacta de tema em **2 estados** (sistema vs oposto ao tema atualmente renderizado).
   - **Tema (`light dark` sem FOUC)**: `<meta name="color-scheme" content="light dark">` + mapeamento em CSS com `:root:has(> head > meta[name="color-scheme"][content="dark"])` (e `light`), inline script mínimo em `try/catch` logo após a `<meta>` (autorizado por hash SHA-256 na CSP), sincronização via evento `storage` entre abas e sem apagar o override quando `matchMedia` mudar sozinho.
2. **Hero editorial + faixa de leitura rápida (15 s para recrutadores)**:
   - `.vn-eyebrow` (`[ 00 — TIMELINE · TEXTO ]`), `<h1>` em `Fraunces` com ênfase em `<em>` (`font-variation-settings: "WONK" 1; color: var(--vn-signal-ink)`), lead em `Schibsted Grotesk`, **no máximo 1** `.vn-btn--signal` por tela (CTA principal), `.vn-btn--secondary` (`Abrir versão 3D`) e ação discreta `Imprimir / PDF`.
   - Faixa compacta de resumo (cargo atual, localização, formação principal e stack central) antes da dobra seguinte.
3. **Linha do tempo de Carreira reversa (`2026 → 1994`)**:
   - `<ol>` semântico de `<li class="vn-timeline-item">` (papel mais recente com `[data-current]`), `<time datetime>` em `JetBrains Mono` tabular (`--vn-signal-ink`), subtítulo e lista concisa de conquistas; divisória decorativa `motifs/timeline_wave.svg` (`alt=""`, fora de superfícies Sinal).
4. **Indicador de progresso de leitura em CSS puro**:
   - Filete `--vn-signal` fixo no topo usando `animation-timeline: scroll()` protegido por `@media (prefers-reduced-motion: no-preference)` e `@supports (animation-timeline: scroll())`, animando apenas `transform: scaleX(...)` na GPU, com `aria-hidden="true"` e sem polyfill JS.
5. **Ano a ano (`1994–2026`) com divulgação progressiva acessível**:
   - Acordeão nativo `<details>` + `::details-content` (sem cabeçalhos dentro de `<summary>` para preservar JAWS/TalkBack), chevron único via `::before` com `mask` e `rotate` posicionado antes do texto, conteúdo encontrável via `Ctrl+F` (`content-visibility: hidden` nativo do `<details>`), e abertura animada via `interpolate-size: allow-keywords` + `transition-behavior: allow-discrete` sob `prefers-reduced-motion: no-preference`.
6. **Projetos em `.vn-work-row` + enriquecimento de `data/projects.js`**:
   - Grade `1fr auto` separada por `--vn-line` que acende para `--vn-signal` no hover, link único no título expandido via `::after { inset: 0 }` (um único alvo de foco), `.vn-chip` para categoria/stack.
   - Adicionar `summary: { 'pt-BR', en }` de 1 linha e localizar `attributes` em `sources/data/projects.js`, eliminando `"GitHub · GitHub · Open Source · Portfólio"` em inglês.
7. **Invariantes de tipografia, layout e acessibilidade**:
   - Todas as fontes em `rem` / `clamp()` com `max / min <= 2.5` (garantindo zoom de 200% — WCAG 1.4.4); `line-height` sem unidade; `min-block-size` no lugar de `height` fixa em botões/chips/cards (WCAG 1.4.12 Text Spacing); medida de leitura `--vn-layout-measure` (`640px` / `60–65ch`); `overflow-wrap: break-word`; `text-wrap: balance` apenas em títulos sem caixa e `text-wrap: pretty` em parágrafos; anel de foco `2px solid --vn-focus` com `offset: 4px` (anel Tinta sobre Sinal); alvos `>= 44 px`; suporte a `@media (forced-colors: active)`.

### 4.4 Entrega técnica, pré-render, print editorial e portões de CI

- **Pré-renderização em build (`vite.config.js`)**: plugin Vite no `transformIndexHtml` / `closeBundle` injeta no `dist/texto.html` o HTML completo gerado a partir dos mesmos módulos de `sources/data/*.js` (padrão `pt-BR`, zero dependência de JS para ler, imprimir ou indexar). `texto.js` hidrata apenas os controles de idioma (`pt-BR` / `en`) e tema, permanecendo dentro do orçamento `<= 3 kB` gzip.
- **Favicons, metadados e dados estruturados**: links relativos `./favicons/favicon.svg`, `./favicons/favicon.ico` e `./favicons/apple-touch-icon.png` (zerando o 404 atual), `<link rel="canonical">`, Open Graph e JSON-LD (`Person` + `ProfilePage`).
- **Folha `@media print` editorial**: evoluir `texto.css:101-118` com `@page { size: A4; margin: 16mm 18mm; }`, `break-inside: avoid` em itens de carreira e projetos, ocultação de navbar/toggles/ondas decorativas, paleta de tinta sobre papel branco e URLs visíveis ao lado dos links externos.
- **Portões de CI reforçados**:
  - `e2e/text.spec.js`: além de `axe-core` WCAG 2.2 AA, verificar que as cores computadas de `backgroundColor` e `color` realmente mudam entre `light` (`#f4ead4` / `#0a0a0a`) e `dark` (`#0a0a0a` / `#e8dec5`), testar sem JS habilitado, testar viewports `320px`, `390px` e `1440px`, zoom `200%` e `prefers-reduced-motion: reduce`.
  - `scripts/check-budget.mjs`: adicionar orçamento para `texto (css)` e validar preload combinando fontes `<= 60 KB`.
  - Integrar verificação `dtcg-contrast` sobre os pares usados na página e elevar metas em `lighthouserc.cjs` (`accessibility: 1`, `performance/best-practices/seo >= 0.98`).

---

## 5. Onda 2 (P2) — Segurança, supply chain, performance e enxugamento de bundle

| ID | Problema | Evidência | Por que importa | Correção concreta | Esf. |
|---|---|---|---|---|---|
| **P2-1** | **Hardening web, privacidade e limpeza/hardening do servidor de sussurros** | Sem meta `Content-Security-Policy` nem `Referrer-Policy` em `index.html`/`texto.html`; Google Fonts (`fonts.googleapis.com`) sem SRI vaza IP/Referer (LGPD/GDPR); `data/i18n.js:181-187,582-588` usa apenas `rel="noreferrer"` (vs `noopener noreferrer` no restante); `Server.js:27-38` grava `uuid` mesmo com `isStandalone === true`; `<canvas>` sem `role`/`aria-label`, `index.html` sem `<noscript>` e `.game` sem `inert` durante `TimelineIgnition`; latente em `InputFlag.js:131` (`new RegExp` ReDoS), `Server.js:58-62,150` (loop de reconexão a cada 2 s + `decode()` sem `try/catch`) e `Whispers.js:98,298,350,461-479,525` (`scene.children.splice`, `.textContent`, matrizes desatualizadas no sort) | Defesa em profundidade, conformidade de privacidade e eliminação de armadilhas caso o mural volte a ficar ativo | Adicionar `<meta name="referrer" content="strict-origin-when-cross-origin">` e meta CSP em `index.html` (`'wasm-unsafe-eval'`, `worker-src 'self' blob:`, `connect-src 'self' data: blob:`) e CSP estrita em `texto.html` (autorizando por hash SHA-256 o micro-script anti-FOUC se adotado) *(limitação do GitHub Pages: `frame-ancestors` e `Permissions-Policy` não funcionam via meta)*; auto-hospedar `Nunito` e `Amatic SC` em `static/fonts/`; padronizar `rel="noopener noreferrer"` em `data/i18n.js`; só gerar `uuid` quando `!isStandalone`; adicionar `aria-label` no `<canvas>`, `<noscript>` e `inert` na abertura; corrigir `InputFlag`/`Server`/`Whispers` (ou arquivá-los) | M |
| **P2-2** | **Hardening de CI e supply chain** | `ci.yml`, `deploy.yml` e `auditoria.yml` rodam `npm install -g npm@12.2.3` e `npx --yes @lhci/cli@0.16.1` sem `--ignore-scripts` nem lockfile; `npm audit --omit=dev` ignora `devDependencies` executadas no CI (`vite`, `playwright`, `sharp`, `@gltf-transform/*`); `readme-kit.yml` usa `ubuntu-latest`, sem `timeout-minutes`, sem `concurrency` e sem `persist-credentials: false`; `deploy.yml:87` não cacheia Chromium do Playwright; `pr-title.yml` sem `concurrency`; `codeql-config.yml` não ignora `pode_apagar` | Fecha lacuna de scripts pós-instalação no CI, detecta vulnerabilidades em tooling de build e acelera deploys | Travar `@lhci/cli` em `devDependencies` (via `npm ci --ignore-scripts`); usar `--ignore-scripts` ou remover `npm install -g`; adicionar `npm audit --audit-level=high` completo em `auditoria.yml`; alinhar `readme-kit.yml` às demais workflows, cachear `~/.cache/ms-playwright` em `deploy.yml`, adicionar `concurrency` em `pr-title.yml` e ignorar `pode_apagar` no `codeql-config.yml` | P |
| **P2-3** | **Performance de CPU, GPU e DOM (subaquático, alocações por frame, draw calls e layout thrash)** | **Subaquático desperdiça superfície**: `Area.js:22-29` mantém áreas visíveis rodando `update()`; `Foliage.js:250` (×4) roda culling + upload de buffer; `Physics.js:247` itera corpos desabilitados e `fixed`; 12 módulos de `World/*` sem guarda `isUnderwater`. **Alocações/frame** (~25–35+/frame): `View.js:629-721` *(item 2.11 incompleto: 3 `Vector3` + 1 objeto/frame)*, `Zones.js:69-70`, `Area.js:143-148`, `Player.js:636,730`, `VisualVehicle.js:1051`, `Ligthing.js:196`, `Tracks.js:236`, `Trails.js:149`, `Tornado.js:234-247`, `PhysicsVehicle.js:294` (`unshift`), `InstancedGroup.js:106`, `PassionParkArea.js:1916-1925`, `SocialArea.js:167`, `Nipple.js:159-166`. **Draw calls/GPU**: 14 águas-vivas = 70 meshes em `MarineLife.js:322-337` (+ leak de `toSafe()`); `DodecahedronGeometry`/`IcosahedronGeometry` recriadas em loop em `UnderwaterWorld.js:419,432`; `Zones.js:39-44` cria previews fora de `#debug`. **DOM thrash**: `Hud.js:375` escreve `compassTrack.style.transform` todo frame; `ParkArcadeHud.js:240-244` anima `left`/`width`; `Map.js:371-376,541-712` registra ~20 listeners `i18n` que disparam `layoutLabels()` em cascata com `getBoundingClientRect()` dentro de loop O(n²). **Qualidade**: `Grass.js`/`KelpForest.js` ignoram `quality.events` e `Rendering.js:82` lê `_nMips` privado só na inicialização | Menos engasgos de GC em sessões longas e dispositivos móveis, menos GPU/CPU desperdiçada debaixo d'água e troca de idioma/abertura de mapa instantâneas | Early-return `isUnderwater` em `Area.js`, `Foliage.js` e módulos de superfície; pular `!body.isEnabled()` e `fixed` em `Physics.js`; reutilizar vetores/matrizes pré-alocados e ring buffer em `PhysicsVehicle`; instanciar águas-vivas (70 → 2 draw calls) e compartilhar geometrias em `UnderwaterWorld`; restringir `zone.preview` ao `#debug`; dirty-check na bússola, compositor `transform` no gauge, 1 único listener `i18n` + layout geométrico no `Map.js`; adaptar `Grass`/`KelpForest`/`bloomPass` à mudança de qualidade | G |
| **P2-4** | **Enxugamento de bundle (~2 MB), assets mortos e código morto** | `Game.js:218-219,245` baixa/parseia `playgroundVisual`, `playgroundPhysical` e `jukeboxMusicNotes` sem uso; `Game.js:238` carrega `whisperFlame.png` em modo standalone; `dist/assets/` envia `KTX2Loader` + `basis_transcoder` (644 KB) sem uso, decoders Draco duplicados (1,31 MB) e `#inspector` (173 KB, além de `cheapDOFPass.repeats` até 100 no `#debug`); `dist/ui/flags/` (259 arquivos, 111 KB) embarcado sem mural; 4 arquivos JS inalcançáveis (`PersonalProps.js` 716L, `Monitoring.js`, `PortalSlabsGeometry.js`, `ObservableMap.js`), métodos mortos em `World.js:101-256`, botão `behindTheScene` residual em `index.html:337`, deps ociosas (`stats-gl`, `@vitejs/plugin-basic-ssl`); 4 arquivos (`Flowers.js`, `Foliage.js`, `HeavenlySky.js`, `MarineLife.js`) ainda importam `BufferGeometryUtils.js` puxando `three` duplicado | Reduz tamanho do `dist/`, elimina requisições inúteis no boot, evita duplicar `three` + `three/webgpu` e remove código enganoso | Remover 3 assets órfãos e condicionar `whisperFlame` a `!isStandalone`; podar `KTX2`/`basis`, `ui/flags/` e `whispers/` via build flags/prune; investigar e dedupar Draco; restringir `#inspector` a `import.meta.env.DEV` e limitar `cheapDOFPass.repeats <= 12`; remover arquivos/métodos/botão/deps mortos; extrair `utilities/geometry.js` substituindo `BufferGeometryUtils` | M |
| **P2-5** | **Edge cases de notificações, relógio, Konami e conquistas** | `Notifications.js:65-110` (dedupe falha quando `pendings` vazia, fila sem limite, sem fallback de `transitionend`); `Cycles.js:23,152,225-247` (relógio `< 1970` dá progresso negativo e crash no boot); `Time.js:49-63` (`bulletTime` usa `Date.now()` em vez de relógio monotônico); `KonamiCode.js:26,52-82` (sem guarda de concorrência, sem `try/catch`, `?cb=` vaza cache, captura teclas dentro de `<input>`); `Achievements.js:125,134,187` (`hacker` impossível dentro de `totalCount` trava 100% e pintura final) | Evita travamento da fila de toasts, crash por relógio desregulado, vazamento de memória no Konami e frustração para quem completa todas as conquistas reais | Corrigir dedupe/teto/timeout em `Notifications.js`; normalizar módulo positivo `((x % 1) + 1) % 1` em `Cycles.js`; migrar `bulletTime` para `performance.now()`; proteger `KonamiCode`; tratar `hacker` como bônus (`31/30`) fora de `totalCount` | P |

---

## 6. Onda 3 (P3) — Engenharia, testes, refatoração e polimento visual

| ID | Frente | Detalhes e evidência | Esf. |
|---|---|---|---|
| **P3-1** | **Linting, typecheck incremental e cobertura de testes** | Adicionar `oxlint` (`oxlint --deny-warnings`, já adotado em `voaneves/site`) ou ESLint flat config (`no-unused-vars`, `no-mixed-operators`, `no-undef`) + `jsconfig.json` (`checkJs` gradual) no `ci.yml`. Ampliar `node --test`: paridade de chaves/placeholders em `data/i18n.js`, `Events.js` (`off` dentro de `trigger`), `storage.js`, `lang.js`, `maths.js`, `underwaterLayout.js`, `ResourcesLoader.js`, `Cycles.js` (`Date.now() < 0`). Ampliar Playwright E2E: mergulho/retorno subaquático + spam de `M`/`Esc`, troca de idioma no 3D, navegação só por teclado sem focus trap, `prefers-reduced-motion` e jogo em `390×844` | M |
| **P3-2** | **Refatoração arquitetural e higiene de código** | Fatiar god classes (`PassionParkArea.js` 2.454L → 5 minijogos + coordenador; `VisualVehicle.js` 1.091L → `SubmarineKit` + `CargoTrophies`; `UnderwaterWorld.js` 1.192L → `SlalomCourse` + `Biomes`); reduzir `Game.getInstance()` gradualmente; centralizar `SEABED_DUNES`/`PLAZA_CLEAR`, leitor de troféus, `clamp` e constantes `STATE_*`/`terrain.size`; separar `game/scripts/` em `ci/` vs `assets/` e arquivar patches pontuais; renomear `Ligthing.js` → `Lighting.js`, corrigir typos (`sanatize`, `is-valide`, `emissiveOuput`, `upwarddDot`, `osciliation`, `setAmbiants`, `mecanism`, `prorgess`), linha duplicada `VisualVehicle.js:851-852`, imports mortos, alinhar licença `MIT` e `npm run check` na raiz, padronizar idioma de comentários | G |
| **P3-3** | **Polimento visual e micro-UX** | **Toasts**: +12–16 px de margem abaixo da bússola (`V-13`). **Pontes de madeira**: estabilizar pranchas/juntas que soltam ou atravessam o guarda-corpo (`V-14`). **Carreira 3D**: aumentar espaçamento vertical dos marcos flutuantes e dar fundo sutil aos subtítulos (`V-15`). **Abertura**: melhorar contraste do aviso de pular, aumentar vinheta inferior e suavizar opacidade do facho sobre placas de ano (`V-16`). **Agro / HUD**: esconder `TURBO HARVEST ↵` durante a contagem e adicionar tooltip/ícone nos 5 losangos de troféu (`V-17`). **Oficina**: ampliar raio do tapete ou alinhar spawn dentro dele, e dar leve emissivo à lousa noturna (`V-18`). **Micro-polimento (`V-19`)**: `"BEHIND THE SCENES"`, `"LIGHT SHOW"`, `"LEFT CTRL"`; `aria-label` nos botões de Áudio e nas 6 amostras de pintura; corrigir tooltips de Opções sobrepondo a linha de baixo; investigar contador `"6 / 6 chapters read"` inflado na abertura + micro-scroll no Home; uniformizar posição do botão `X` entre Mapa e Contato; suavizar bordas duras dos god rays subaquáticos; restringir folhas de outono à ilha para não flutuarem sobre mar aberto | M |

---

## 7. Deriva de documentação a sincronizar

Atualizar [`01-Arquitetura.md`](01-Arquitetura.md) junto às entregas:

1. [`01-Arquitetura.md:13`](01-Arquitetura.md#L13): cita `~40 mil linhas` em `Game/` — o total real é **37.755 linhas** em `sources/` (`35.765` em `sources/Game/`).
2. [`01-Arquitetura.md:29-32`](01-Arquitetura.md#L29-L32): ordem de boot omite `Loading` (`Game.js:149`), `Quality.setAdaptive()` (`Game.js:159`) e `this.world.step(1)` (`Game.js:281`).
3. [`01-Arquitetura.md:41`](01-Arquitetura.md#L41): cita `"55 assinaturas de tick"` — há **58** call sites estáticos e **65–66** callbacks ativos em regime.
4. [`01-Arquitetura.md:72`](01-Arquitetura.md#L72): afirma que alguns dos 6 acessos diretos a `localStorage` não têm `try/catch` — todos os 6 têm; porém `Menu.js:339` também acessa direto e `Reveal.js`/`TimelineIgnition.js` usam `storage.js`.
5. [`01-Arquitetura.md:74-83`](01-Arquitetura.md#L74-L83): tabela de chaves omite `controlsHint` (`Reveal.js:105-107`) e `ignition` (`TimelineIgnition.js:10,32,213`).
6. *(Resíduo do plano 2026-12-01, item `2.11`)*: `View.js` ainda aloca `Vector3`/`Vector2`/objeto por frame (coberto em **P2-3**).
7. *(Resíduo do plano 2026-12-01, item `1.1`)*: `sources/index.html` manteve o botão `data-name="behindTheScene"` (coberto em **P2-4** e **P1-3**).

---

## 8. Pendências herdadas do plano anterior (2026-12-01, removido) & checklist visual pendente

### 8.1 Itens do plano de 2026-12-01 (encerrado em 2026-12-11)

- **2.1 / 8.3**: ✅ **Feito em 2026-12-11:** `ViewCulling` aplicado em `Flowers.js` e `Trees.js` (troncos) e grade de `Grass.js` ajustada (`132×132`, espaçamento `0.30`).
- **2.5**: ✅ **Feito em 2026-12-11:** frustum culling completo adicionado em `PassionParkArea.js` (`parkGroup` e `fxGroup`), removendo os draw calls do Parque das Paixões fora da tela.
- **2.6**: ⛔ **Bloqueado por ferramenta externa (`ffmpeg`):** reencodar músicas de `320 kbps` para `128–160 kbps` (`-12 MB`).
- **2.8**: ⛔ **Bloqueado por ferramenta externa (`toktx`):** gerar texturas KTX2/ETC1S em produção.
- **2.9**: ✅ **Feito em 2026-12-11:** `UnderwaterWorld` carregado sob demanda no mergulho (`World.ensureUnderwaterWorld()`) e `PassionParkArea` carregado de forma assíncrona após o boot (`Areas.ensureCircuit()`).
- **1.4 (resto)**: ✅ **Já atendido:** o pedestal `0` do **X** possui destino configurado (`https://x.com/voaneves` em `data/social.js`).
- **5.6 / 5.8**: ✅ **Feito em 2026-12-11:** adicionados pássaros costeiros (`World/Birds.js`, 1 draw call GPU) e poeira ao frear (`World/BrakeDust.js`, 1 draw call instanciado); rochas/corais esculpidos e compartilhados em `UnderwaterWorld.js` e torre hidrodinâmica + anéis/hidroplanos frontais no submarino em `VisualVehicle.js`.
- **7.3**: ⛔ **Não executado (decisão de layout):** terreno de `256 m` aguarda decisão de layout ([Mapas](05-Mapas.md)).
- **G6**: ✅ **Feito em 2026-12-11:** playtest automatizado em Desktop (`1280×720`) e Mobile portrait (`390×844`, toque) coberto em `e2e/game.spec.js` (Lighthouse completo de `texto.html` permanece em P1-7 / Seção 4).

### 8.2 Cenários de runtime ainda não testados na auditoria de 2026-12-10

- Mobile portrait `390×844` **dentro do jogo** (joystick touch Nipple, overlap do HUD, Mapa e Menu pós-clique).
- Landscape mobile (`844×390`) e ultrawide (`2560×1080`).
- Troca de aba por 30+ s no meio da condução, resize dinâmico no meio do jogo e spam rápido `M`/`Esc`.
- Disparo manual de `WEBGL_lose_context` e validação da meta CSP proposta em `preview` local (WebGPU, WebGL2, Rapier WASM, Draco worker `blob:`, Howler e `#debug`).
- Inspeção do painel `#debug` + `#stats` ao vivo.

---

## 9. Verificado OK (não reabrir)

- **Paridade `data/i18n.js`**: `370/370` chaves idênticas entre `pt-BR` e `en`, 0 strings vazias, 0 mismatches de `{placeholder}`, 0 chaves ausentes em chamadas `t()`/`data-i18n*`.
- **Segurança XSS em produção**: todos os `innerHTML` vêm de módulos estáticos internos (`TimelineRoad.js:233` escapa `<` e `&`; `Bubble.js:253` desenha em `<canvas>` via `fillText`), zero `eval`/`new Function`/`document.write`/`postMessage`.
- **Privacidade e links**: zero analytics ou chamadas geo-IP (`countryCode` usa apenas `Intl.DateTimeFormat`); todos os links externos usam `noopener` (e `noreferrer`).
- **Dependências de debug**: `tweakpane`, plugins e `Inspector` são carregados dinamicamente apenas com `#debug` / `#inspector` (não entram no chunk inicial).
- **Delta spike, DPR alto, ano e limites subaquáticos**: `Ticker` limita `delta <= 1/30`, `Viewport` limita `pixelRatio <= 1.5`, `TimelineRoad` não depende de `getFullYear()`, `PhysicsVehicle` contém o submarino em `r <= 72` e o fundo do mar, pools de confete/rastros/fogo têm teto fixo e `TimelineIgnition`/`Loading` limpam listeners e geometrias.
- **DOM em loops**: zero `querySelector` dentro de métodos `update*()`.
- **CI principal**: ações pinadas por SHA de 40 caracteres, `permissions: {}` no topo, `persist-credentials: false`, `ubuntu-24.04`, `npm ci --ignore-scripts`, `deploy` restrito à `main`.

---

## 10. Critérios de aceite e comandos de verificação

Ao concluir cada onda, rodar a partir de `game/`:

```bash
npm test
npm run lint
npm run build
npm run check:budget
npm run audit:dist
npm run verify:glb
npm run test:e2e
npm audit --audit-level=high
```

Critérios mínimos de liberação para o plano completo:

1. **Onda 0**: 0 armadilhas de foco no teclado, 0 vazamentos para elementos ocultos, WebGL/WebGPU context loss recuperável ou com saída para `texto.html`, `20×900` e `0` px sem OOM/`NaN`, nenhuma corrida de estado em `Overlay`/`Menu`/`Modals`, "Rever a abertura" funcionando e todos os teleportes/respawns caindo livres em piso plano.
2. **Onda 1**: Mapa sem colisões de rótulos, Pin `Formação` resolvido, 0 vazamentos PT/EN em HUD/Minijogos/`texto.html`/leitores de tela, pinça e gamepad desconectado sem `NaN`/trava; e na frente `@voaneves/brand` de `texto.html`: light/dark reais com tokens `--vn-*`, pré-renderizado sem JS, 0 violações `dtcg-contrast` e `axe-core` em `320px`/`390px`/`1440px`, Lighthouse >= 0.98/1.00, `@media print` editorial e 0 erros 404.
3. **Onda 2**: Meta CSP + `Referrer-Policy` ativos sem violações no console, fontes auto-hospedadas, redução mensurável do `dist/` (chunks KTX2/Draco/flags/assets mortos), 0 alocações por frame nos loops quentes do `View`/`Player`/`Zones`/`Area`, módulos de superfície pausados no subaquático e `hacker` não bloqueando 100% das pinturas.
4. **Onda 3**: ESLint + `jsconfig` passando no CI, suíte unitária e E2E cobrindo os fluxos críticos e polimento visual validado nos 3 viewports (`1440×900`, `390×844`, `844×390`).
