<a id="top"></a>

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/voaneves/timeline/main/assets/logo/logo-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/voaneves/timeline/main/assets/logo/logo-light.svg" />
  <img alt="Timeline logo: a T whose crossbar is a timeline path, with a red dot for now" src="https://raw.githubusercontent.com/voaneves/timeline/main/assets/logo/logo-light.svg" width="112" height="112" />
</picture>

<h1>Victor Neves Timeline</h1>

<p>
  <strong>A career timeline you can drive through: a 3D island and underwater world built on Three.js WebGPU and Rapier physics.</strong><br />
  <sub>
    With a plain text version for those who would rather read —
    <kbd>Three.js 0.187</kbd> · <kbd>WebGPURenderer</kbd> · <kbd>Rapier3D WASM</kbd> · <kbd>Vite 8</kbd>
  </sub>
</p>

<p>
  <a href="https://voaneves.github.io/timeline/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/voaneves/timeline/main/assets/buttons/live-dark.svg" /><img alt="Open the timeline" src="https://raw.githubusercontent.com/voaneves/timeline/main/assets/buttons/live-light.svg" height="40" /></picture></a>
  <a href="#how-it-works"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/voaneves/timeline/main/assets/buttons/how-dark.svg" /><img alt="How it works" src="https://raw.githubusercontent.com/voaneves/timeline/main/assets/buttons/how-light.svg" height="40" /></picture></a>
</p>

<p><sub>Need an interactive experience like this? <a href="https://voaneves.com/en/#contact"><strong>Let's talk →</strong></a></sub></p>

<p>
  <a href="https://github.com/voaneves/timeline/blob/main/LICENSE"><img src="https://img.shields.io/github/license/voaneves/timeline?style=flat-square&color=0A0A0A" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/Three.js-0.187_(WebGPU)-B80000?style=flat-square" alt="Three.js WebGPU" />
  <img src="https://img.shields.io/badge/Physics-Rapier3D_WASM-0A0A0A?style=flat-square" alt="Rapier3D WASM" />
  <a href="https://github.com/voaneves/timeline/actions/workflows/deploy.yml"><img src="https://img.shields.io/github/actions/workflow/status/voaneves/timeline/deploy.yml?style=flat-square&label=deploy" alt="Deploy status" /></a>
</p>

<p>
  <a href="https://voaneves.github.io/timeline/">Live demo</a> ·
  <a href="#about-the-project">About</a> ·
  <a href="#how-it-works">Architecture</a> ·
  <a href="#running-locally">Running Locally</a> ·
  <a href="#project-structure">Structure</a> ·
  <a href="#contact">Contact</a>
</p>

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/voaneves/timeline/main/assets/brand/rule-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/voaneves/timeline/main/assets/brand/rule-light.svg" />
  <img alt="" src="https://raw.githubusercontent.com/voaneves/timeline/main/assets/brand/rule-light.svg" width="100%" />
</picture>

<a id="about-the-project"></a>
## About the project

Drive around a toy island to explore Victor Neves's career, projects and contacts, then dive into the underwater world. Visitors who would rather read get the same content as a [text version](https://voaneves.github.io/timeline/texto.html).

**Live demo:** <https://voaneves.github.io/timeline/>

<a id="how-it-works"></a>
## How it works

```mermaid
flowchart LR
  DATA["game/sources/data (pt-BR · en)"] --> GAME["3D world (Three.js WebGPU, WebGL 2 fallback)"]
  DATA --> TEXT["texto.html (text version)"]
  ASSETS["game/static (.glb, textures, sounds)"] --> GAME
  GAME --> CI["CI: tests · build · budget · browser smoke"]
  TEXT --> CI
  CI --> PAGES["GitHub Pages"]
```

<dl>
  <dt><strong>Rendering &amp; TSL shaders (<code>THREE.WebGPURenderer</code>)</strong></dt>
  <dd>Node-based materials with palette textures, directional shadows, water and radial fog, falling back to WebGL 2.</dd>
  <dt><strong>Physics &amp; vehicle (<code>@dimforge/rapier3d</code>)</strong></dt>
  <dd>A <code>192 × 192 m</code> heightfield island with rigid-body collisions, 4-wheel suspension, trails, tracks, keyboard, touch and gamepad input, and persistent achievements.</dd>
  <dt><strong>Audio &amp; quality tiers</strong></dt>
  <dd>Spatial audio with <code>Howler.js</code> and adaptive desktop and mobile rendering presets.</dd>
</dl>

<a id="running-locally"></a>
## Running locally

Requires **Node.js 22+**; CI runs the version in `.nvmrc` (26) and installs with npm 12 (`packageManager` in `game/package.json`).

```bash
git clone https://github.com/voaneves/timeline.git
cd timeline/game
npm ci
npm run dev            # Vite dev server
npm run build          # production bundle -> game/dist
```

From the repository root, `npm run check` runs the same gates as CI. Developer docs (pt-BR) live in [`docs/`](./docs/Home.md).

<a id="project-structure"></a>
## Project structure &amp; licensing

| Path | Role |
| :--- | :--- |
| [`game/`](./game/readme.md) | The site: Three.js + Rapier engine, assets and build scripts |
| [`docs/Home.md`](./docs/Home.md) | Architecture, areas &amp; content, assets pipeline, development, improvement plan |
| `assets/` | Logo and README artwork |
| [`LICENSES.md`](./LICENSES.md) | Third-party licences |

<a id="contact"></a>
## Contact

<p>
  <a href="https://voaneves.com/en/#contact"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/voaneves/timeline/main/assets/buttons/hire-dark.svg" /><img alt="Let's talk" src="https://raw.githubusercontent.com/voaneves/timeline/main/assets/buttons/hire-light.svg" height="40" /></picture></a>
  <a href="https://voaneves.com/en/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/voaneves/timeline/main/assets/buttons/site-dark.svg" /><img alt="voaneves.com" src="https://raw.githubusercontent.com/voaneves/timeline/main/assets/buttons/site-light.svg" height="40" /></picture></a>
</p>

<a href="https://linkedin.com/in/voaneves">LinkedIn</a> · <a href="mailto:victorneves478@gmail.com">E-mail</a>

<p align="center">
  <img alt="VOANEVES mark" src="https://raw.githubusercontent.com/voaneves/timeline/main/assets/brand/mark-duo.svg" width="32" height="32" />
</p>

<p align="center"><sub>Released under the <a href="./LICENSE">MIT License</a> · Third-party notices in <a href="./LICENSES.md">LICENSES.md</a> · © 2026 <a href="https://github.com/voaneves">Victor Neves</a> · <strong>VOANEVES.</strong></sub></p>

<p align="center"><sub><a href="#top">↑ Back to top</a></sub></p>
