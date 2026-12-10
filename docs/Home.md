# Timeline 3D — Documentação

<!-- docs-sync:inicio — gerado por docs-sync.sh; não edite à mão -->
> 📌 **Versão da documentação:** revisada até o commit [`25dfb29`](https://github.com/voaneves/timeline/commit/25dfb2909061d06c8493755def44a75aa854c2c2) do código (`main`, 03/12/2026). Mudanças posteriores ainda não estão refletidas aqui; o marcador fica em `.docs-sync`.
<!-- docs-sync:fim -->

**Portfólio e linha do tempo de carreira de Victor Neves em forma de jogo 3D**: o visitante dirige um veículo por uma ilha (e por um mundo subaquático) e encontra a carreira, os projetos, os contatos e uma série de minijogos e conquistas.

O jogo fica em `game/` (Three.js WebGPU/TSL + Rapier3D, Vite) e é publicado no GitHub Pages em <https://voaneves.github.io/timeline/>. Esta documentação é escrita para quem mantém o código. O README da raiz traz o resumo para visitantes.

## Páginas

| Página | Conteúdo |
|---|---|
| [Arquitetura](01-Arquitetura.md) | Boot, módulos do `Game`, loop por frame, renderização, física, mundos (superfície e subaquático), persistência |
| [Áreas e conteúdo](02-Areas-e-conteudo.md) | Áreas da ilha, interações, conquistas, respawns, mapa, onde editar textos e dados |
| [Assets e pipeline](03-Assets-e-pipeline.md) | Modelos `.glb`, texturas, sons, scripts de geração/patch, compressão e verificação, números medidos |
| [Desenvolvimento e deploy](04-Desenvolvimento.md) | Rodar localmente, variáveis de ambiente, atalhos de debug, teste visual, build e CI |
| [Mapas: investigação, proposta e o que foi construído](05-Mapas.md) | Análise com dados dos dois mapas, a proposta "a ilha é a linha do tempo" e o resultado medido da execução (estrada-anel, marcos de ano, Formação, Jardim de Corais, Abismo) |
| [Plano de melhorias](plan-improvement.md) | Investigação de performance, UX/UI, visual e modelos (2026-12-01) com a lista priorizada do que fazer |
| [Plano de melhorias v2 (2026-12-10)](plan-improvement-v2.md) | Auditoria consolidada em 3 frentes (Visual/UX ao vivo em WebGPU, Código e Adversarial) + especificação `@voaneves/brand` para `texto.html`, organizada em ondas P0–P3 |

## Em uma frase por camada

- **Conteúdo**: `game/sources/data/*.js` (carreira, projetos, fatos por ano, social, conquistas, textos pt-BR/en).
- **Mundo**: `game/static/areas/areas.glb` (cenário da ilha) + módulos em `game/sources/Game/World/`.
- **Motor**: singleton `Game` (`game/sources/Game/Game.js`) que cria ~50 módulos e os liga ao `Ticker`.
- **Entrega**: `npm run build` em `game/` → `game/dist/` → GitHub Pages (`.github/workflows/deploy.yml`).
