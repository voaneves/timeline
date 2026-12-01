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

Da raiz, `npm run check` faz verify estrito + build + audit, a mesma sequência do CI.

## Variáveis de ambiente (`game/.env*`)

| Variável | Efeito |
|---|---|
| `VITE_COMPRESSED_MODELS` | `1` usa os `*-compressed.glb` (padrão em produção) |
| `VITE_COMPRESSED` | `1` usa também texturas/imagens comprimidas |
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
| `#debug` | painel Tweakpane (carregado sob demanda) e conquista `debug` |
| `#stats` | contador de FPS e draw calls |
| `#inspector` | inspetor da cena |

## Teste visual automatizado

Headless com SwiftShader quebra o Rapier (`now is not a function` a cada frame). Use um Chrome real:

- Um Chrome dedicado ao timeline, com perfil próprio e CDP na porta 9333, iniciado com `--disable-renderer-backgrounding`, `--disable-backgrounding-occluded-windows`, `--disable-features=CalculateNativeWinOcclusion` e `--mute-audio`. Ele roda e renderiza mesmo sem foco, não pede aprovação de depuração remota e não toca som.
- Pegue o jogo na página com `(await import(urlDoGameJs)).Game.getInstance()`, em que a URL é a de `/Game/Game.js` em `performance.getEntriesByType('resource')`.
- Para enquadrar algo, use `view.setMode(2)` (câmera livre) e `view.freeMode.setLookAt(...)`. Volte com `view.setMode(1)`.
- Para dirigir, use `Input.dispatchKeyEvent` (W/A/S/D ou setas, Shift, Espaço) com `Emulation.setFocusEmulationEnabled`.

**Armadilha do dev server**: `vite.config.js` usa `restart({ restart: ['../static/**'] })`. Qualquer escrita em `static/` (regerar um `.glb`, por exemplo) reinicia o servidor e reotimiza as dependências. Uma aba já aberta fica com duas cópias do Rapier, a física lança exceção a cada frame e o player entra em respawn contínuo, com som de teleporte e buzina. Feche a aba, reinicie o Vite (`--force`) e recarregue. No Windows, o `node` do Vite pode ficar órfão na porta: encerre o processo que escuta a porta.

## Deploy

`.github/workflows/deploy-pages.yml` (push na `main`): `npm ci` → `verify:glb --strict` → `build` → `audit:dist` → publica `game/dist` no GitHub Pages. O código da raiz (`src/`, `index.html`, `assets/js`) não é publicado.

Commits: Conventional Commits em inglês, sem gitmoji.
