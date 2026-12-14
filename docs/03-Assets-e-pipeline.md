# Assets e pipeline

[← Início](Home.md)

## Onde ficam

`game/static/` é servido como está (`publicDir`). Os maiores grupos são sons (22 MB, dos quais 18 MB são as três músicas), UI (3,9 MB), decoders Draco (3,6 MB, removidos do `dist`), áreas (2,7 MB) e veículo (1,3 MB).

## Modelos (`.glb`)

Cada modelo editável `x.glb` tem um `x-compressed.glb` (Draco) ao lado. Em produção o loader usa os comprimidos (`VITE_COMPRESSED_MODELS=1`). Números de 2026-12-01:

| Modelo | Bruto → comprimido | Triângulos | Materiais / texturas |
|---|---|---|---|
| `areas/areas.glb` (cenário da ilha) | 2,1 MB → 636 KB | 28 mil | 27 / 13 PNG |
| `terrain/terrain.glb` | 387 KB → 11 KB | 32,8 mil | — |
| `vehicle/default.glb` (picape) | 0,96 MB → 43 KB | ~9,4 mil | 6 / — |
| `scenery/scenery.glb` | 395 KB → 117 KB | 4 mil | 2 / 1 |
| `playground/playgroundVisual.glb` | 93 KB → 26 KB | 2,5 mil | 3 / — |

Os demais (árvores, cercas, postes, tijolos, presentes, caixas) já são distribuídos só em Draco e têm poucas centenas de triângulos cada. O estilo é low-poly com paleta em textura (`static/palette.png`, 128×4: cada material aponta para um swatch).

**Em cena**: 603–624 mil triângulos e 160–320 draw calls, quase constantes em qualquer ponto da ilha. A maior parte vem da grama e da folhagem instanciadas, não dos modelos.

## Scripts (`game/scripts/`)

Rode de dentro de `game/` (os imports resolvem `node_modules` a partir do script). Pastas: `ci/` (`verify-glb`, `audit-dist`, `check-budget`, `serve-dist`, `smoke`), `assets/` (geradores, `compress.js`, `analyze-maps`) e `archive/` (patches e builders pontuais já aplicados: `build-map-phase5`, `patch-areas-phase4`, `remove-onlyfans`, `add-social-logos`, `propose-maps`; só para regenerar a ilha).

| Script | Faz |
|---|---|
| `build-vehicle.mjs` | gera `static/vehicle/default.glb` (picape + emblema Timeline) |
| `build-map-phase5.mjs` | gera o layout da ilha a partir dos originais em `resources/backup-pre-phase5/`: terreno, estradas (a estrada-anel vem de `sources/data/timelineRoad.js`), pontes (inclusive a do anel), respawns, árvores e props, e os minimapas `ui/map/map-day` e `map-night` com o anel, os anos e a ponte |
| `patch-areas-phase4.mjs` | patch do `areas.glb`: letras VICTOR NEVES e totem do Social |
| `add-social-logos.mjs` | logos em pedra da marca Timeline e do site nos pedestais do Social e remoção do pedestal vazio; idempotente (versão em `extras.logoVersion`) |
| `remove-onlyfans.mjs` | remove o canto OnlyFans do Social (logo, pedestal, colisor, referências); idempotente |
| `generate-career-textures.mjs`, `generate-content-images.mjs`, `generate-intro-labels.mjs`, `generate-visual-assets.mjs`, `generate-underwater-map.mjs` | geram texturas e imagens por código (sharp + SVG) |
| `analyze-maps.mjs`, `propose-maps.mjs` | métricas de cobertura e percurso dos mapas e imagens anotadas em `docs/img/maps/`; `analyze-maps.mjs --built` mede o layout construído (ver [Mapas](05-Mapas.md)) |
| `generate-underwater-map.mjs` | minimapa `ui/map/map-underwater` a partir de `sources/data/underwaterLayout.js` (fundo, Jardim de Corais, trilha, Abismo) |
| `compress.js` | Draco (e KTX2/etc1s se houver `toktx`) para todos os `.glb` de uma pasta: `node scripts/assets/compress.js static <subpasta>` |
| `verify-glb.mjs` | valida o contrato dos `.glb` (`npm run verify:glb`, `--strict` no CI) |
| `audit-dist.mjs` | audita o `dist/` de produção (`npm run audit:dist`) |

**Regenerar a ilha.** O `build-map-phase5.mjs` sempre parte dos originais, então os patches do `areas.glb` precisam rodar de novo, nesta ordem (a cadeia reproduz os assets byte a byte, exceto o `.webp`, que varia com a versão do encoder):

```bash
cd game
node scripts/archive/build-map-phase5.mjs && node scripts/archive/patch-areas-phase4.mjs && node scripts/archive/remove-onlyfans.mjs && node scripts/archive/add-social-logos.mjs
for d in benches birchTrees bricks bushes cherryTrees explosiveCrates fences flowers lanterns oakTrees poleLights respawns scenery terrain; do node scripts/assets/compress.js static $d; done
```

O builder termina com checagens (canais sob as pontes, cabeceiras, áreas, respawns e cada marco de ano em terra firme) e sai com erro se alguma falhar.

**Depois de mudar um `.glb`**, regenere só o comprimido daquela pasta (`node scripts/assets/compress.js static areas`). `npm run compress` reprocessa todo o `static/` e mexe em arquivos que você não tocou. Para um arquivo só, use os mesmos argumentos do `compress.js`:

```bash
node_modules/.bin/gltf-transform draco static/vehicle/default.glb static/vehicle/default-compressed.glb \
  --method edgebreaker --quantization-volume mesh --quantize-position 12 --quantize-normal 6 \
  --quantize-texcoord 12 --quantize-color 2 --quantize-generic 12
```

## Texturas

Há 347 PNG em `static/`, e os mapas de UI também têm versão `.webp`. Sem `toktx` (KTX-Software) no PATH, o `compress.js` pula o KTX2 e as texturas vão em PNG. Os 20 `.ktx` existentes não são usados por padrão.

## Sons

86 MP3. As três músicas (`sounds/musics/Sudo.mp3`, `Boy.mp3`, `Baguira.mp3`, ~2,6 min cada) estão em **320 kbps**, com ~6 MB cada, e carregam sob demanda (`preload: false`). Os efeitos carregam no início.

## Ativos legados

Os assets sem uso (`easter/`, `blackFriday/`, `christmas/`, `circuit/`, `ui/previews/easter.*`) foram arquivados em 2026-12-01. Ainda ficam no repositório os encoders Draco (`static/draco/**/draco_encoder.js`), que o `dist` descarta.
