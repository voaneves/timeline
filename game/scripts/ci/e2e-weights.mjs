#!/usr/bin/env node
// Regrava e2e/shard-weights.json (os pesos de e2e-shard.mjs) a partir dos relatórios JSON do Playwright.
// Cada fatia do CI envia test-results/results.json no artefato playwright-report-<n>:
//   gh run download <id> -D <pasta> -p 'playwright-report-*'
//   node scripts/ci/e2e-weights.mjs <pasta> [<pasta de outra execução> ...]
// Cada argumento é uma execução. O peso é a duração da última tentativa, em segundos, na média das execuções.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { testsIn } from './e2e-shard.mjs'

export function toWeights(reports)
{
    const seen = new Map()
    for(const report of reports)
        for(const { key, spec } of testsIn(report))
            for(const test of spec.tests ?? [])
            {
                const last = test.results?.at(-1)
                if(last && last.status !== 'skipped')
                    seen.set(key, [ ...seen.get(key) ?? [], last.duration ])
            }
    return Object.fromEntries([ ...seen ]
        .map(([ key, ms ]) => [ key, Math.round(ms.reduce((a, b) => a + b, 0) / ms.length / 100) / 10 ])
        .sort((a, b) => b[1] - a[1]))
}

if(process.argv[1] === fileURLToPath(import.meta.url))
{
    const files = process.argv.slice(2).flatMap((folder) =>
        readdirSync(folder, { recursive: true }).filter((name) => name.endsWith('results.json')).map((name) => join(folder, name)))
    if(!files.length)
    {
        console.error('uso: node scripts/ci/e2e-weights.mjs <pasta com results.json> [...]')
        process.exit(2)
    }

    const target = join(dirname(fileURLToPath(import.meta.url)), '../../e2e/shard-weights.json')
    // Testes que não rodaram nestes relatórios (o smoke não roda o runtime.spec.js) mantêm o peso anterior
    const weights = { ...JSON.parse(readFileSync(target, 'utf8')), ...toWeights(files.map((file) => JSON.parse(readFileSync(file, 'utf8')))) }
    writeFileSync(target, JSON.stringify(weights, null, 4) + '\n')
    console.log(`${Object.keys(weights).length} pesos gravados de ${files.length} relatório(s)`)
}
