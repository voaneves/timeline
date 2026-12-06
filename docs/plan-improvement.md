# Plano de melhorias

[← Início](Home.md)

Investigação de 2026-12-01 em seis frentes: performance, UX, UI, visual e sensação, nível de detalhe e modelos 3D. Ela combina leitura do código (~40 mil linhas), estatísticas dos `.glb` e assets, e uma sessão real no Chrome, dirigindo e visitando as áreas por teleporte. Cada item traz evidência (arquivo:linha ou medição), sugestão e esforço (**P** horas, **M** um dia, **G** vários dias).

Status dos planos anteriores:
- **`PLAN-UNDERWATER.md`**: 100% implementado (T7.0–T7.5) e removido. A implementação diverge do plano em nomes: `setUnderwaterMode` (`PhysicsVehicle.js:719`) e `setUnderwaterFilter` (`Audio.js:716`) em vez de `setMode`, conquistas renomeadas, atmosfera dentro do `UnderwaterWorld`.
- **`PLAN-3D.md`**: removido; o que restava dele está em "Pendências herdadas do plano 3D", no fim.

## Medições de referência

| Medida | Valor |
|---|---|
| FPS (Chrome dedicado, 1440×900, pixel ratio 1, nível 0) | 60 (teto do vsync; ainda sem medir folga) |
| FPS (Chrome principal com outras abas) | ~19 |
| Draw calls | 164–318 conforme a área (o PLAN-UNDERWATER tinha orçamento de 180) |
| Triângulos em cena | 603–624 mil em **qualquer** ponto da ilha |
| Geometrias / texturas na GPU | 752 / 96 |
| Heap JS | ~160 MB |
| Carregamento até a cena (dev, `#skip`) | ~20 s |
| Bundle | `index` 1,18 MB + `three.webgpu` 734 KB + Rapier WASM 1,57 MB + Draco 719 KB |

---

## 1. Correções (bugs e inconsistências) — fazer primeiro

| # | Problema | Evidência | Sugestão | Esf. |
|---|---|---|---|---|
| 1.1 | ✅ **Feito em 2026-12-01:** classes, referências (`ClosingManager`, `Menu`, `Game.js`, `Audio.js`) e assets exclusivos movidos para `pode_apagar/` — **5 classes de área são código morto**: `BowlingArea`, `CookieArea`, `ToiletArea`, `BehindTheSceneArea` e `CircuitArea` existem, mas `Areas.js:18-28` só instancia 9 classes (o nó `circuit` vira `PassionParkArea`). Os minijogos delas (boliche, cookie, cabine, bastidores, circuito com medalhas 28/34/42 s e Top 5), suas conquistas (`strike`, `cookie`, `toiletDown`, `circuitFinish*`, `circuitLeaderboard`) e chaves (`vn_circuit_*`, `vn_cookies_count_v1`) nunca rodam | `Areas.js:18-28`; nenhum `new BowlingArea/CookieArea/ToiletArea/BehindTheSceneArea/CircuitArea`; `CircuitArea` só é importada pelas constantes `STATE_*` | decidir por área: reativar (nó no `areas.glb` + entrada em `Areas.js` + conquista em `data/achievements.js`) ou mover classes e assets (`static/behindTheScene/`, `static/circuit/` etc.) para `pode_apagar/`. Não adicionar as conquistas sem reativar as áreas, senão elas ficam impossíveis | M |
| 1.2 | ✅ **Feito em 2026-12-02:** chamada removida de `Whispers.js` — Conquista `whisper` não existe; o mural só aparece com `VITE_SERVER_URL` | `Whispers.js:323`; `World.js:91-93` | se o mural voltar, criar a conquista; senão, remover a chamada | P |
| 1.3 | ✅ **Feito em 2026-12-01** (`REMOVED_RESPAWNS` no `build-map-phase5.mjs`) — Respawns `onlyFans` e `test` ainda existem; o respawn "mais próximo" pode levar ao canto vazio do Social ou ao ponto de teste | `respawnsReferences.glb`; `build-map-phase5.mjs:254` | remover os dois nós (script idempotente, como o `remove-onlyfans.mjs`) | P |
| 1.4 | ✅ **Feito em 2026-12-01:** logos em pedra da marca Timeline (Repositório, pedestal de 180°) e do site (Site, 103°) via `scripts/add-social-logos.mjs`; pedestal vazio de 25° removido; cada ponto interativo ancorado no seu pedestal (`pedestal` em `data/social.js`). Resta: logo do X sem link — Social: 8 pedestais no arco, 5 logos e 6 links. Há **2 pedestais vazios**, um **logo do X sem link**, Site e Repositório **sem logo**, e os losangos interativos não se alinham aos pedestais | captura da área; `data/social.js`; `SocialArea.setLinks` distribui por ângulo (raio 6) sem olhar os pedestais | um pedestal por link, com o logo certo, e o ponto interativo ancorado no pedestal (`ref` por link no glb) | M |
| 1.5 | ✅ **Feito em 2026-12-02:** "Timeline Rover" nos textos e "ROVER" no velocímetro — O HUD chama o veículo de **"AGRO-ROVER"**, mas o modelo é uma picape die-cast (e o texto da home fala em "Agro-Rover") | `i18n.js:265/609`, `i18n.js:10/363` | renomear para algo coerente (ex.: "Timeline Rover"), nas duas línguas | P |
| 1.6 | ✅ **Feito em 2026-12-02:** placeholder do sussurro pelo i18n (inclusive na troca de idioma); "WebGL" é nome de tecnologia e fica — Textos fixos em inglês numa interface pt-BR | `Whispers.js:386` ("Your message here"), `Options.js:95` ("WebGL") | passar pelo i18n | P |
| 1.7 | ✅ **Feito em 2026-12-01:** o builder deixa um corredor sem árvores entre cada respawn e o centro da sua área — Carreira: uma árvore no meio do caminho, colada ao spawn, cobre as pedras da linha do tempo | captura do respawn `career` | mover a árvore (layout em `build-map-phase5.mjs`) ou o respawn | P |
| 1.8 | ✅ **Feito em 2026-12-01:** rampas de sentido único (setas animadas no sentido do lançamento, pares decolagem/pouso, trilhos sólidos e catraca) — StuntPark: a rampa fica colada ao spawn do Início, com a base sobre a água; logo na saída o carro sobe a rampa, derruba as letras VICTOR NEVES e pode ficar preso entre a rampa e uma árvore (o bloqueio em si é o comportamento esperado de barreira) | sessão dirigindo: W por 2 s a partir do spawn | afastar a rampa uns 10 m do spawn e da linha das letras | P |
| 1.9 | ✅ **Feito em 2026-12-02:** plugin próprio recarrega a página inteira no lugar de `vite-plugin-restart` — **Dev server**: qualquer escrita em `static/` reinicia o Vite. A aba aberta fica com o Rapier duplicado, entra em respawn em loop e dispara som de teleporte e buzina várias vezes por segundo | `vite.config.js:172` (`restart({ restart: ['../static/**'] })`); erro `getUint8ArrayMemory0 … memory` | trocar por reload completo da página (`server.watch` + `full-reload`) ou limitar o restart a `../static/**/*.json`; no `Player`, não respawnar em loop quando a física lança exceção | P |

## 2. Performance

| # | Problema | Evidência | Sugestão | Esf. |
|---|---|---|---|---|
| 2.1 | 🟡 **Parcial em 2026-12-02:** grama e folhagem enviam à GPU só o que a câmera enxerga (`utilities/ViewCulling.js`) e a lâmina de grama tem 2 segmentos: de ~610 mil para 270–320 mil triângulos. Resta chegar a < 250 mil — **~600 mil triângulos em qualquer ponto**: grama e folhagem não fazem culling por distância nem LOD | medição por área (603–624 mil) | culling por célula do `Grass.js` (só células perto da câmera) e LOD/impostor para árvores distantes; meta < 250 mil. **Pré-requisito do terreno de 256 m** avaliado em [Mapas §5](05-Mapas.md): sem o culling, a grama cresce com a área | G |
| 2.2 | ✅ **Feito em 2026-12-01:** `Quality.setAdaptive()` desce para o nível 1 após 4 s abaixo de ~40 FPS (só desce; respeita a troca manual) — Sem ajuste automático de qualidade: nível inicial 0 no desktop e 1 no mobile, com troca só manual nas Opções (`Options.js:57`) | `Quality.js:13`; `Ticker.deltaAverage` usado só em `PhysicsVehicle.js:715` | baixar pixel ratio, bloom e sombra quando `deltaAverage` passar de ~20 ms por 3 s, e subir de volta com histerese | M |
| 2.3 | ✅ **2026-12-02:** DOF desligável já atendido, "Qualidade: Baixa" o remove — ✅ **Feito em 2026-12-01:** pixel ratio máximo 1,5 e bloom com 3 mips. Resta: DOF desligável — Pós-processo pesado: bloom de 5 mips + DOF sempre ligados no nível 0, com pixel ratio até 2 | `Rendering.js:82/87`, `Viewport.js:24-25` | teto de pixel ratio 1,5; bloom com 3 mips; DOF desligável nas Opções | P |
| 2.4 | **Avaliado em 2026-12-02:** shadow map 2048 mantido (60 fps na máquina de teste; 1024 não foi comparado) — ✅ **Feito em 2026-12-01:** `castShadow` desligado em folhas, flores e confete. Resta: avaliar shadow map 1024 — Muitos objetos projetam sombra (folhas, flores, confete, folhagem) num shadow map de 2048 | `Leaves.js:281`, `Flowers.js:156`, `Confetti.js:116`, `Foliage.js:197`, `Ligthing.js:23` | tirar `castShadow` de partículas e flores; avaliar 1024 com cascata simples | P |
| 2.5 | **2026-12-02:** fundir os corais por material economizou só 4 draw calls e foi descartado; o excesso está em terra (materiais do `areas.glb`) — Draw calls acima do orçamento (até 318 contra 180) | medição | instanciar o que ainda é mesh por área (folhagem, flores); juntar materiais do `areas.glb` (27) por atlas da paleta. Os 33 marcos de ano custam 2 draw calls e a trilha e o Abismo, 2 instâncias. Os 6 corais do Jardim seguem o padrão antigo, um mesh por peça (~25 a mais, só debaixo d'água), e são os primeiros candidatos a instanciar | M |
| 2.6 | ⛔ **Depende de instalar `ffmpeg`** (ausente na máquina em 2026-12-02) — Músicas em 320 kbps: 18 MB só de trilha | `static/sounds/musics/*.mp3` | reencodar em 128–160 kbps (ou Opus/WebM com fallback MP3): ~12 MB a menos | P |
| 2.7 | ✅ **Feito em 2026-12-02:** loops de ambiente com `lazy` só baixam quando ficam audíveis; corrigido também o `onend` de loop — Sons de ambiente longos carregam no início | `Audio.js:84` (`preload` padrão) | `preload: false` para ondas, vento, chuva e fogo, carregando ao entrar na zona | P |
| 2.8 | ⛔ **Depende de instalar KTX-Software** (`toktx`) — Texturas sem KTX2 em produção | `compress.js` sem `toktx`; 347 PNG | instalar KTX-Software no CI e gerar KTX2/etc1s, ou WebP onde KTX2 não couber | M |
| 2.9 | **2026-12-02:** three e Rapier já saem em chunks próprios; resta o carregamento sob demanda de áreas — Bundle principal de 1,18 MB sem divisão | `dist/assets/index-*.js`; sem `manualChunks` | separar three, rapier e gsap em chunks e carregar áreas pesadas (PassionPark, Underwater) sob demanda | M |
| 2.10 | ✅ **Feito em 2026-12-01:** damping só é enviado ao WASM quando muda, e corpos dormindo são pulados — Chamadas WASM por corpo a cada frame (damping na água) | `Physics.js` `update` (~210-270) | aplicar o damping só na transição dentro/fora d'água | P |
| 2.11 | ✅ **Feito em 2026-12-02:** as alocações de `View.js` — ✅ **Feito em 2026-12-01:** buffer circular no `Ticker`, `upsideDown` sem `Vector3` e `clampVal` fora do loop. Resta: `View.js` — Alocações por frame | `PhysicsVehicle.js:259` (`new Vector3`), `:511` (closure), `View.js:602-628/765`, `Ticker.js:37-44` (`unshift`/`splice`/`reduce`) | vetores e funções reaproveitados; buffer circular no Ticker | P |
| 2.12 | ⛔ **2026-12-02:** adiado; sem custo medido que justifique a troca — 55 assinantes de `tick` com `for…in` sobre array esparso | `Events.js:50-60` | lista ordenada única; pular módulos de áreas fora do frustum | M |

## 3. UX

| # | Problema | Evidência | Sugestão | Esf. |
|---|---|---|---|---|
| 3.1 | ✅ **Feito em 2026-12-02:** versão em texto (`texto.html`) ligada pelo carregamento, pelo convite e pela falha do 3D — 🟡 **Parcial em 2026-12-01:** a tela de carregamento apresenta a proposta e leva ao jogo com um clique. Resta a versão texto — **Nenhum atalho para quem não quer jogar** (recrutador): sem "pular intro", versão em texto nem currículo visível | o único atalho é `#skip`, não documentado (`Reveal.js:48/100`) | na tela inicial, botões "Ver currículo / versão texto" e "Pular intro"; a página 2D antiga pode virar essa versão (ver 6.1) | M |
| 3.2 | ✅ **Feito em 2026-12-01:** tela de carregamento editorial no padrão de mercado (arte-chave do jogo, título, etapa por extenso, percentual, cronômetro, barra fina, dicas rotativas e botão "Explorar a ilha") — Carregamento opaco: só um anel, sem percentual nem texto, por ~20 s | captura da tela de loading; `ResourcesLoader.js:60-73` já tem callback de progresso, não usado no `Overlay` | barra ou percentual ligado ao callback, mais uma frase sobre o que está carregando | P |
| 3.3 | ✅ **Feito em 2026-12-02:** notificação de controles na primeira visita, conforme teclado, toque ou gamepad — Sem dica de controles contextual na primeira vez | modo detectado em `Inputs.js:60/322` e não usado para dicas | chip de 5 s conforme o dispositivo (teclado: WASD/setas; touch: joystick; gamepad) | P |
| 3.4 | ✅ **Feito em 2026-12-02:** primeira visita segue `navigator.languages` (pt e en) — Idioma sempre pt-BR para visitante novo | `I18n.js:14-20` (só `localStorage`) | usar `navigator.language` como fallback (`en*` → en) | P |
| 3.5 | ✅ **Concluído em 2026-12-02:** mensagem própria quando não há WebGPU nem WebGL 2 — 🟡 **2026-12-02:** o cartão de falha agora leva à versão em texto; a mensagem segue genérica — Falha de WebGPU/WebGL só mostra "Tentar novamente" | `Game.js:81-100` | mensagem específica e link para o conteúdo (versão texto ou site) | M |
| 3.6 | ✅ **Feito em 2026-12-02:** `role="dialog"`, `aria-modal`, Tab preso no modal e foco devolvido a quem usa teclado — Foco de modal: não volta ao gatilho ao fechar e não fica preso no modal | `Modals.js:132-200`; sem `role="dialog"`/`aria-modal` | guardar e restaurar `activeElement`; `inert` no fundo; `role="dialog" aria-modal="true" aria-labelledby` | P |
| 3.7 | ✅ **Feito em 2026-12-02:** reveal curto e câmera sem solavanco com `prefers-reduced-motion` — `prefers-reduced-motion` parcial | coberto em CSS e `Title.js:10`, mas não em `Reveal.js`, transições de modal e câmera | pular as animações do Reveal e reduzir o balanço da câmera | P |
| 3.8 | ✅ **Feito em 2026-12-02:** coberto pela versão em texto, ligada também pelo menu — Conteúdo da carreira, projetos e lab só existe em canvas/3D (exceto o card da Carreira) | `CareerArea.js:75` tem `.tl-live` acessível; o resto não tem | espelho textual (`sr-only`) ou a versão texto do 3.1 | G |

## 4. UI

| # | Problema | Evidência | Sugestão | Esf. |
|---|---|---|---|---|
| 4.1 | ✅ **Feito em 2026-12-02:** 44 px em abas, fechar, Opções e pins do mapa (`style/mobile.styl`) — Alvos de toque abaixo de 44 px | `interactiveButtons.styl:89-92` (36 px), `contact.styl:6-7` (38 px) | `min-width/height: 44px` em `@media (pointer: coarse)` | P |
| 4.2 | ✅ **Feito em 2026-12-02:** piso de 12 px no toque, menos os rótulos dos pins do mapa (sobrepõem) — Texto de 9,5 a 11 px | `menu.styl:32/217/242`, rótulos da bússola e do velocímetro em `hud.styl` | mínimo de 12 px para rótulos e 14 px para corpo no mobile | P |
| 4.3 | ✅ **Feito em 2026-12-02:** `viewport-fit=cover`, safe-area nos elementos de canto e `dvh` no menu — Sem safe-area nem `dvh`: botões dos cantos e o menu podem ficar sob a barra do Safari ou o notch | `menu.styl:134/141` (`100vh`), nenhum `env(safe-area-inset-*)` | `100dvh` com fallback e `padding: env(safe-area-inset-*)` | P |
| 4.4 | ✅ **Feito em 2026-12-02** — Tooltips só no hover, não no foco por teclado | ~30 `html:not(.is-mode-touch) &:hover` | repetir os seletores com `:focus-visible` | P |
| 4.5 | ✅ **Feito em 2026-12-02** — `whispers.styl:17` tira o outline sem substituto | — | estilo `:focus-visible` | P |
| 4.6 | ✅ **Feito em 2026-12-02:** rótulos traduzidos nos botões de fechar (o menu mantém "Voltar", igual ao texto visível) — Botões de fechar inconsistentes ("Voltar" sem `aria-label`, "Sair") | `index.html:309/986/1062/1104/223` | um só rótulo e `aria-label` | P |
| 4.7 | ✅ **Feito em 2026-12-02:** `aria-live` removido do HUD subaquático; no inspetor do mapa ficou, porque só muda por escolha — `aria-live` em HUD subaquático e mapa pode anunciar a cada movimento | `index.html:161/1125` | anunciar só mudanças de zona ou alvo | P |

## 5. Visual, sensação e nível de detalhe

| # | Observação | Evidência | Sugestão | Esf. |
|---|---|---|---|---|
| 5.1 | O direcionamento visual funciona: paleta costeira quente, low-poly coerente, ciclo dia/noite com boa leitura, HUD limpo | capturas do Início, Social, Lab e Santuário | manter | — |
| 5.2 | ✅ **2026-12-05:** o dither passou a valer só para as copas na frente do carro (as de trás ficam sólidas) — ✅ **Feito em 2026-12-02:** a folha mantém a forma e a transparência perto do carro usa dither de Bayer em pixel de tela — A dissolução por dithering das copas perto do carro forma "nuvens" de pixels quadrados, que destoam do estilo limpo | capturas do Início e da Carreira (copas rosadas e verdes) | dither em blue noise ou temporal, ou um fade de alpha com `alphaHash`, e raio menor | M |
| 5.3 | ✅ **Feito em 2026-12-02:** o modo de leitura já pedia para zerar o desfoque, mas `cheapDOF` não tinha `strength`; agora tem — O DOF tilt-shift desfoca o topo da tela: os quadros do Lab (título e lista) ficam ilegíveis | captura do Lab (DTCG Contrast, lista à direita) | reduzir o DOF ao ler um painel (como já acontece no modo cinemático) ou foco dinâmico no ponto interativo | P |
| 5.4 | Os pedestais vazios do Social e a árvore na Carreira quebram a composição (ver 1.4 e 1.7) | capturas | — | — |
| 5.5 | ✅ **Feito em 2026-12-02:** placa traseira "VN" (adesivo e cor do emblema ficaram de fora) — O veículo ganhou o emblema cromado da marca Timeline na grade, sem marca de terceiros. Ainda falta personalidade de marca no resto do carro | `build-vehicle.mjs` | placa traseira "VN", adesivo da linha do tempo na porta, cor da recompensa no emblema | P |
| 5.6 | 🟡 **2026-12-02:** borboletas instanciadas perto de cinco áreas (`World/Butterflies.js`, um draw call, desligadas com `prefers-reduced-motion`); pássaros e poeira ao frear não foram feitos — Pouca vida ambiente em terra comparada ao subaquático (que tem cardumes, bolhas e plâncton) | sessão | pássaros e borboletas instanciados perto das áreas, poeira ao frear, marcas de pneu que somem | M |
| 5.7 | ⛔ **Avaliado em 2026-12-02:** a suspensão física já comprime no pouso e o `StuntPark` já dá som e efeito; sem mudança — Sensação de direção: aceleração rápida (≈20 m em 2 s) e boa resposta | sessão com W, D, setas, Shift e Espaço | avaliar um leve "squash" da suspensão ao pousar e um som de impacto proporcional | P |

| 5.8 | ✅ **Feito em 2026-12-01:** subaquático refinado com a referência do Tidewater: cáusticas em rede sobre areia pálida, feixes sutis, superfície vista de baixo, neve marinha, névoa de profundidade, algas em tons naturais e argolas finas. Em 2026-12-02 os cardumes dobraram (128 peixes). Próximos: rochas e corais com mais forma e a geometria do submarino | capturas antes/depois | — | M |

## 6. Repositório e manutenção

| # | Problema | Evidência | Sugestão | Esf. |
|---|---|---|---|---|
| 6.1 | ✅ **Feito em 2026-12-03:** legado movido para `pode_apagar/`; o Pages passou a publicar pelo GitHub Actions (antes a publicação da raiz sobrescrevia o jogo) — Código legado da versão anterior na raiz (página 2D + mundo 3D próprio) que não vai ao ar | `src/`, `index.html`, `assets/js/*.min.js`, `worker.js`, `scripts/build.mjs`; o deploy publica só `game/dist` | decidir: reaproveitar a página 2D como "versão texto" (3.1) ou mover para `pode_apagar/` | M |
| 6.2 | ✅ **Feito em 2026-12-01:** `easter/`, `blackFriday/`, `christmas/`, `circuit/` e `previews/easter.*` movidos para `pode_apagar/` — Assets sem referência | `static/easter/`, `static/blackFriday/`, `static/ui/previews/easter.*`, encoders Draco em `static/draco/` | remover (o `dist` já os descarta) | P |
| 6.3 | ✅ **Feito em 2026-12-02:** scripts em WebP; PNGs movidos para `pode_apagar/` — Duplicatas PNG e WebP dos mapas de UI no repositório | `static/ui/map/*.png` (1,8 MB) | o jogo e o minimapa do HUD só usam o WebP; os PNG ainda são lidos por `analyze-maps.mjs` e `propose-maps.mjs` (máscara de terra). Passar esses scripts para WebP e parar de gerar o PNG no `build-map-phase5.mjs` e no `generate-underwater-map.mjs` | P |
| 6.4 | ✅ **Feito em 2026-12-03:** CI com Playwright em SwiftShader (não precisa de runner com GPU), smoke em produção, Lighthouse da versão em texto, CodeQL e Dependabot — Sem testes automatizados de jogo | — | smoke test no CI: build + abrir o `dist` num Chrome real (não SwiftShader) e checar `Game.getInstance().world` e zero exceções por 10 s | M |

## Pendências herdadas do plano 3D

- **G6**: playtest em Desktop (WebGPU e WebGL2) e Mobile, com Lighthouse. É o único checkbox aberto.
- Decisões que mudaram e valem como referência: a Máquina do Tempo abre o repositório no GitHub; o site é publicado direto de `game/dist` (sem `play/`); o gradiente da grama é o de `Grass.js:127-130`; a conquista `areas` tem meta 8 (`data/areas.js`).

## Mapas (de [Mapas](05-Mapas.md))

Executado em 2026-12-01: estrada-anel com 33 marcos de ano, Formação, ponte do anel, "Voltar a 1994", pins dos distritos, Pista de testes, minimapa no HUD, e no subaquático o fundo em rampa, o Abismo, o Jardim de Corais e a trilha. Pendentes:

| # | Item | Esf. |
|---|---|---|
| 7.1 | ✅ **Feito em 2026-12-03:** Oficina com 8 projetos; Lab aposentado no código, com migração do progresso salvo — Decidir a fusão Projetos + Lab ("Oficina"): hoje 4 dos 6 itens do Lab repetem Projetos | M–G |
| 7.2 | ✅ **Feito em 2026-12-03:** `data/yearFacts.js` com 15 anos documentados (currículo e antiga linha do tempo); os outros mostram só o ano. UNICAMP passou a 2012–2018, como no currículo — Mais fatos por ano em `data/timeline.js` (hoje 10 dos 33 marcos têm texto, além do 2026, "agora"); é o que transforma o anel em jornada sem ampliar o terreno | P |
| 7.3 | ⛔ **Avaliado em 2026-12-03, não executado:** o impedimento é o layout, não o desempenho ([Mapas](05-Mapas.md)); aguarda decisão — Terreno de 256 m, só depois do 2.1 | G |
| 7.4 | ✅ **Feito em 2026-12-02:** luz e névoa caem conforme o submarino se aproxima do Abismo (`UnderwaterWorld.updateAbyssLight()`) — Escurecer de fato o Abismo (névoa e luz por profundidade em `WorldManager.enterUnderwater`) | P |

## 8. Performance com acabamento (pedido de 2026-12-02)

Melhorar ainda mais a performance sem perder qualidade nem detalhe, com uma experiência elegante e surpreendente. Meta: abaixo de 250 mil triângulos e menos draw calls em terra, com capturas de antes e depois sem perda visível, e a carga percebida mais curta.

| # | Item |
|---|---|
| 8.1 | ✅ **Feito em 2026-12-02:** o pré-render síncrono (`PreRenderer`) era o maior custo até o convite — Medir o custo por parte (GPU, CPU por tick, draw calls por material, tempo até o convite) |
| 8.2 | ✅ **Feito em 2026-12-02:** rastros desligados fora da cena, rastro do turbo oculto quando apagado, menos peças projetando sombra; média de ~225 para ~206 draw calls — Reduzir draw calls em terra |
| 8.3 | 🟡 **2026-12-02:** meta não atingida (265 a 325 mil triângulos); o que resta daria ganho marginal — Fechar a meta de triângulos (flores e demais instâncias sem culling) |
| 8.4 | ✅ **Feito em 2026-12-02:** pré-render removido; convite em 3,6 a 4,9 s no build local (antes 7 s com cache de shaders e 11 a 18 s sem). Custo: mais travadas na primeira visita de cada área, na ilha toda. Com cache frio, visitando área por área: sem pré-render, uma das medições teve 21 a 37 quadros acima de 40 ms por área principal (piores de 117 a 367 ms) e outra, 4 a 18; com pré-render, 1 a 5. Reversível voltando o `PreRenderer`. `compileAsync` foi testado e descartado (em segundo plano a cena sumia; aguardado, não ganhava tempo). Não feito: adiar os MP3 — Encurtar o carregamento até o convite |
| 8.5 | ✅ **2026-12-05:** o voo também se repete pelo menu ("Rever a abertura") e ao completar os 33 anos — ✅ **2026-12-05:** na estrada, cada ano aceso pela primeira vez solta facho e confete, e os 33 disparam o voo (`World/TimelineBeams.js`) — ✅ **2026-12-05:** abertura da primeira visita (`World/TimelineIgnition.js`): voo de ~12 s pela estrada de 1994 a hoje, com fachos nos marcos, ano e fatos na tela; pulável, fora com `prefers-reduced-motion`, `#ignition` força a repetição. Com cache de shaders frio houve ~20 quadros acima de 40 ms (pior 267 ms); aquecido, nenhum — ✅ **Feito em 2026-12-02:** na chegada o rover dá um pulo e solta confete (não com `prefers-reduced-motion` nem `#skip`) — Entrada na ilha com mais elegância e surpresa |
| 8.6 | ✅ **2026-12-05:** aquecimento distribuído dos shaders (`Rendering.warmUp`): 6 objetos por quadro passam sem recorte depois do carregamento, sem atrasar o convite. Voo da primeira visita com cache frio no build local: de 21 quadros acima de 40 ms (2,3 s somados) para 3 a 5 (0,2 a 0,4 s) — Engasgos na primeira vez de cada área |
| 8.7 | ✅ **2026-12-05:** durante o voo os 33 anos passam como um dia inteiro: amanhece em 1994 e anoitece em hoje, com os postes acesos (`Cycles.scrub`, `TimelineIgnition`); o céu volta à hora do jogo no fim — Efeito surpreendente na abertura |
| 8.8 | ✅ **2026-12-05:** o voo termina com fogos sobre o ano de hoje, em um draw call criado no começo do voo para o shader não engasgar o final (`World/TimelineFireworks.js`) — Final da abertura |

## Ordem sugerida

1. **Sprint de correções** (1 dia): 1.2, 1.4 (logo do X), 1.5, 1.6, 1.9, 3.4, 4.1–4.3. (1.1, 1.3, 1.7 e 1.8 estão feitos.)
2. **Performance** (3–5 dias): o que resta de 2.3, 2.4 e 2.11, mais 2.6 e 2.7 (rápidos); depois 2.1 (destrava o 7.3) e 2.5.
3. **Recrutador primeiro** (2–3 dias): o restante de 3.1 (versão texto), 3.3, 6.1 e 7.2.
4. **Acabamento visual** (2–3 dias): 5.2, 5.3, 5.5, 5.6.
5. **Acessibilidade e manutenção** (contínuo): 3.6–3.8, 4.4–4.7, 6.3, 6.4, G6.
6. **Decisões de conteúdo** (humanas): 7.1 e o que entra em 7.2.
