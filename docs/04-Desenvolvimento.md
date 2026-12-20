# Desenvolvimento e deploy

[← Início](Home.md)

## Rodar

```bash
cd game
npm install
npm run dev            # Vite (porta fixa: npm run dev -- --port 5199 --strictPort)
npm run build          # gera game/dist (com prune-dist)
npm run preview        # serve o dist
npm run verify:glb     # contrato dos .glb (--strict no CI)
npm run audit:dist     # auditoria do dist de produção
```

Da raiz, `npm run check` faz verify estrito + build + audit, os primeiros portões do CI (que ainda roda testes, orçamento e navegador, ver **CI e deploy**).

## Variáveis de ambiente (`game/.env*`)

| Variável | Efeito |
|---|---|
| `VITE_COMPRESSED_MODELS` | `1` usa os `*-compressed.glb` (padrão em produção) |
| `VITE_COMPRESSED` | `1` usa também as texturas KTX2 (padrão em produção; `0` volta aos PNG). O transcodificador Basis roda em `basis/ktx2-worker.js`, gerado no build |
| `VITE_PLAYER_SPAWN` | respawn inicial (padrão `landing`) |
| `VITE_GAME_PUBLIC` | expõe `window.game` |
| `VITE_SERVER_URL` | servidor do mural `Whispers`; vazio = mural oculto |
| `VITE_MUSIC` | toca a playlist automaticamente ao iniciar (`Audio.js:254`) |
| `VITE_DAY_CYCLE_PROGRESS`, `VITE_YEAR_CYCLE_PROGRESS` | fixa a hora do dia / estação |
| `VITE_LOG` | imprime o banner de `data/consoleLog.js` no console (`index.js:5`) |
| `VITE_WHISPERS_COUNT` | quantidade de mensagens do mural |

## Atalhos na URL

| Hash | Efeito |
|---|---|
| `#skip` | pula a intro (avança sozinha, 4× mais rápida) |
| `#ignition` | repete a abertura da linha do tempo (primeira visita) |
| `#debug` | painel Tweakpane (carregado sob demanda) e conquista `debug` |
| `#stats` | contador de FPS e draw calls |
| `#inspector` | inspetor da cena |

## Teste visual automatizado

Para aparência e desempenho, use um Chrome real com GPU (o headless por software serve só para a fumaça funcional, ver **Testes**):

- Um Chrome dedicado ao timeline, com perfil próprio e CDP na porta 9333, iniciado com `--disable-renderer-backgrounding`, `--disable-backgrounding-occluded-windows`, `--disable-features=CalculateNativeWinOcclusion` e `--mute-audio`. Ele roda e renderiza mesmo sem foco, não pede aprovação de depuração remota e não toca som.
- Pegue o jogo na página com `(await import(urlDoGameJs)).Game.getInstance()`, em que a URL é a de `/Game/Game.js` em `performance.getEntriesByType('resource')`.
- Para enquadrar algo, use `view.setMode(2)` (câmera livre) e `view.freeMode.setLookAt(...)`. Volte com `view.setMode(1)`.
- Para dirigir, use `Input.dispatchKeyEvent` (W/A/S/D ou setas, Shift, Espaço) com `Emulation.setFocusEmulationEnabled`.

**Assets no dev server**: qualquer mudança em `static/` recarrega a página inteira (plugin `reload-on-static` do `vite.config.js`), sem reiniciar o servidor. No Windows, o `node` do Vite pode ficar órfão na porta: encerre o processo que escuta a porta. Depois de editar código com HMR, os módulos ganham `?t=` na URL: scripts de teste devem importar a URL que a página carregou.

## CI e deploy

O GitHub Pages publica pelo GitHub Actions (Settings → Pages → Source: **GitHub Actions**). A página 2D e o mundo 3D antigos que ficavam na raiz foram removidos; `game/` é o site.

| Workflow | Quando | O que faz |
|---|---|---|
| `ci.yml` | PR, manual e chamado pelo deploy | `npm ci --ignore-scripts`, `npm audit` das dependências de produção, `npm test`, `verify:glb --strict`, `build`, `audit:dist`, `check:budget`; depois Playwright (jogo e versão em texto, em 10 fatias) e Lighthouse da versão em texto |
| `deploy.yml` | push na `main` | CI → publica o mesmo `dist` testado (repete uma vez se o GitHub falhar) → `scripts/ci/smoke.mjs` e os testes `@smoke` contra o site no ar; falha abre uma issue. Push só de documentação não republica, e um push novo cancela a execução anterior |
| `codeql.yml` | push, PR e semanal | análise de segurança (`.github/codeql-config.yml` ignora os decodificadores de terceiros) |
| `auditoria.yml` | semanal | vulnerabilidades e produção respondendo |
| `pr-title.yml` | PR | título em Conventional Commits |
| `readme-kit.yml` | push | contraste das artes do README |

Dependências: o Dependabot (`.github/dependabot.yml`) agrupa `three` e Rapier à parte, porque um salto neles pede teste visual.

O Pages não tem rollback por API: para voltar, reverta o commit e dê push.

`game/static/worker.min.js` desativa o service worker da antiga página 2D (mesmo caminho) em quem já visitou o site.

## Testes

Em `game/`:

```bash
npm test               # integridade dos dados e do worker de desativação
npm run check:budget   # tamanhos do dist (depois do build)
npm run test:e2e       # Playwright contra o dist servido em /timeline/
```

`test:e2e` usa o Chromium headless com SwiftShader (WebGL 2 por software), instalado com `npx playwright install chromium`. Ele carrega o jogo, clica no convite, dirige, abre o mapa e exige zero exceções e zero respostas com erro. Mede funcionamento, não aparência nem desempenho: isso continua no Chrome com GPU, descrito acima. Com `BASE_URL`, os mesmos testes rodam contra o site publicado, menos `e2e/runtime.spec.js` (viewports extremos, resize, aba oculta, perda de contexto e `#debug`): esses cenários pertencem ao build e pesariam demais no smoke em produção. `RUNTIME=1` os inclui numa execução manual.

No CI os testes rodam em fatias paralelas, equilibradas pela duração de cada teste e não pela contagem: `scripts/ci/e2e-shard.mjs` lê a lista do Playwright e os pesos de `e2e/shard-weights.json` e entrega cada `arquivo:linha` a uma fatia; teste sem peso recebe a mediana. O número de fatias é a `matrix` de `ci.yml`. Para recalibrar os pesos quando entrarem testes ou as durações mudarem:

```powershell
gh run download <id-da-execução> -D $env:TEMP\run1 -p 'playwright-report-*'
node scripts/ci/e2e-weights.mjs $env:TEMP\run1   # aceita várias pastas, uma por execução
```

Commits: Conventional Commits em inglês, sem gitmoji.
