# Política de Segurança / Security Policy

## Versões suportadas

O jogo é publicado de forma contínua a partir da branch `main`. Só a versão em produção (https://voaneves.github.io/timeline/) recebe correções de segurança. Branches, forks e commits antigos não são suportados.

| Versão | Suportada |
| :----- | :-------- |
| `main` (produção) | :white_check_mark: |
| Qualquer outra branch ou commit | :x: |

## Como reportar uma vulnerabilidade

**Não abra uma issue pública** para falhas de segurança.

Use o relato privado do GitHub: aba **Security** deste repositório, **Report a vulnerability**.

Inclua, se puder: a URL ou o arquivo afetado, os passos para reproduzir (ou uma prova de conceito mínima), o impacto que você enxerga e o navegador e sistema usados.

## O que esperar

- Confirmação do recebimento em até **7 dias**.
- Avaliação inicial (se foi reproduzida e qual a gravidade) em até **14 dias**.
- Aviso quando a correção for publicada, com crédito pela descoberta se você quiser.

Este é um projeto pessoal, sem equipe dedicada: os prazos são um esforço de boa-fé, não um compromisso contratual. Não há programa de recompensas (bug bounty).

## Escopo

Dentro: o código deste repositório, o site publicado em https://voaneves.github.io/timeline/ e os fluxos de build e de CI.

Fora:

- o site não tem contas, servidor próprio nem banco de dados; progresso e conquistas ficam no `localStorage` do próprio visitante, então alterar os seus (por exemplo, para destravar conquistas) não é uma vulnerabilidade;
- falhas na infraestrutura do GitHub, que devem ser reportadas ao GitHub;
- negação de serviço, força bruta ou engenharia social;
- relatórios automáticos de scanners sem impacto demonstrado;
- cabeçalhos HTTP que o GitHub Pages não permite configurar, sem um risco concreto explicado.

Teste só no seu próprio navegador, não acesse dados de terceiros e dê um prazo razoável para a correção antes de divulgar.

---

## English summary

Only the production site (https://voaneves.github.io/timeline/, built from `main`) receives security fixes.

**Please do not open a public issue.** Report vulnerabilities privately through the **Security** tab, **Report a vulnerability**, with the affected URL or file, reproduction steps and the impact you see.

This is a personal project: I aim to acknowledge reports within 7 days and give an initial assessment within 14 days. There is no bug bounty. The site has no accounts, backend or database, so editing your own `localStorage` is not a vulnerability. GitHub infrastructure, denial of service, brute force, social engineering and unproven scanner output are out of scope.
