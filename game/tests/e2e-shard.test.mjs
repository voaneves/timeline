import { test } from 'node:test'
import assert from 'node:assert/strict'
import { plan, testsIn } from '../scripts/ci/e2e-shard.mjs'
import { toWeights } from '../scripts/ci/e2e-weights.mjs'

const spec = (title, line, ...durations) => ({ title, line, file: 'a.spec.js', tests: [ { results: durations.map((duration) => ({ duration, status: 'passed' })) } ] })
const report = { suites: [ { title: 'a.spec.js', specs: [ spec('longo', 1, 90_000), spec('tema claro', 5, 9000, 20_000), spec('tema escuro', 5, 10_000) ], suites: [ { title: 'grupo', specs: [ spec('curto', 9, 10_000) ] } ] } ] }

test('e2e-shard: cada linha roda em uma fatia, e linhas repetidas somam o peso', () =>
{
    const tests = testsIn(report)
    const shards = plan(2, tests, toWeights([ report ]))
    assert.deepEqual(shards.flatMap((shard) => shard.locations).sort(), [ 'e2e/a.spec.js:1', 'e2e/a.spec.js:5', 'e2e/a.spec.js:9' ])
    assert.deepEqual(shards.map((shard) => shard.weight), [ 90, 40 ])
})

test('e2e-shard: teste sem peso recebe a mediana e não fica de fora', () =>
{
    const shards = plan(1, testsIn(report), { 'a.spec.js › longo': 90 })
    assert.equal(shards[0].locations.length, 3)
    assert.equal(shards[0].weight, 360)
})

test('e2e-weights: usa a última tentativa, a chave com o grupo e ordena do maior para o menor', () =>
{
    assert.deepEqual(Object.entries(toWeights([ report ])), [ [ 'a.spec.js › longo', 90 ], [ 'a.spec.js › tema claro', 20 ], [ 'a.spec.js › tema escuro', 10 ], [ 'a.spec.js › grupo › curto', 10 ] ])
})
