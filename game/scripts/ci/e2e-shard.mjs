#!/usr/bin/env node
// Fatias do Playwright equilibradas por duração. O --shard do Playwright corta por contagem e na ordem dos arquivos,
// e aqui um só arquivo (runtime.spec.js) soma perto de metade do tempo. Este script distribui teste a teste, do mais
// longo para o mais curto, sempre para a fatia mais leve, com os pesos de e2e/shard-weights.json.
// Uso: node scripts/ci/e2e-shard.mjs <fatia, a partir de 1> <total>   -> imprime os arquivo:linha da fatia.
// Teste sem peso recebe a mediana, então um teste novo nunca fica de fora.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')

/** Testes de um relatório JSON do Playwright: { key, location, spec }. A chave não muda quando a linha muda. */
export function testsIn(report)
{
    const found = []
    const walk = (suite, path) =>
    {
        for(const spec of suite.specs ?? [])
            found.push({ key: [ ...path, spec.title ].join(' › '), location: `e2e/${spec.file}:${spec.line}`, spec })
        for(const child of suite.suites ?? [])
            walk(child, [ ...path, child.title ])
    }
    for(const suite of report.suites ?? [])
        walk(suite, [ suite.title ])
    return found
}

/** Divide os testes em `total` fatias { locations, weight }. A mesma entrada dá sempre o mesmo resultado. */
export function plan(total, tests, weights)
{
    const known = tests.map((test) => weights[test.key]).filter((weight) => weight > 0).sort((a, b) => a - b)
    const median = known.length ? known[Math.floor(known.length / 2)] : 1

    // Testes gerados por laço dividem a mesma linha e o filtro arquivo:linha roda todos: são uma unidade só
    const units = new Map()
    for(const { key, location } of tests)
        units.set(location, (units.get(location) ?? 0) + (weights[key] > 0 ? weights[key] : median))

    const shards = Array.from({ length: total }, () => ({ locations: [], weight: 0 }))
    for(const [ location, weight ] of [ ...units ].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)))
    {
        const lightest = shards.reduce((best, shard) => shard.weight < best.weight ? shard : best)
        lightest.locations.push(location)
        lightest.weight += weight
    }
    return shards
}

if(process.argv[1] === fileURLToPath(import.meta.url))
{
    const [ index, total ] = process.argv.slice(2).map(Number)
    if(!Number.isInteger(index) || !Number.isInteger(total) || index < 1 || index > total)
    {
        console.error('uso: node scripts/ci/e2e-shard.mjs <fatia> <total>')
        process.exit(2)
    }

    // --list aplica o testIgnore (com BASE_URL, o runtime.spec.js já sai) e não sobe o servidor
    const env = { ...process.env }
    delete env.PLAYWRIGHT_JSON_OUTPUT_FILE
    delete env.PLAYWRIGHT_JSON_OUTPUT_NAME
    const list = execFileSync(process.execPath, [ join(root, 'node_modules/@playwright/test/cli.js'), 'test', '--list', '--reporter=json' ], { cwd: root, env, maxBuffer: 1 << 26 })
    const weights = JSON.parse(readFileSync(join(root, 'e2e/shard-weights.json'), 'utf8'))

    const shard = plan(total, testsIn(JSON.parse(list)), weights)[index - 1]
    if(!shard.locations.length)
    {
        console.error(`fatia ${index}/${total} vazia`)
        process.exit(1)
    }
    console.error(`fatia ${index}/${total}: ${shard.locations.length} teste(s), ~${Math.round(shard.weight)} s`)
    console.log(shard.locations.join('\n'))
}
