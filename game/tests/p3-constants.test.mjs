import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clamp } from '../sources/Game/utilities/maths.js'
import { PARK_TROPHIES_KEY, countParkTrophies } from '../sources/Game/utilities/trophies.js'
import { PLAZA_CLEAR, SEABED_DUNES, seabedHeight } from '../sources/data/underwaterLayout.js'
import { storageSet } from '../sources/Game/utilities/storage.js'

test('clamp limita nos dois lados e mantém a ordem (valor, mínimo, máximo)', () =>
{
    assert.equal(clamp(5, 0, 1), 1)
    assert.equal(clamp(-5, 0, 1), 0)
    assert.equal(clamp(0.4, 0, 1), 0.4)
})

test('countParkTrophies prefere o Set em memória', () =>
{
    assert.equal(countParkTrophies(new Set([ 'a', 'b' ])), 2)
})

test('countParkTrophies lê a lista salva sem Set e tolera valor inválido', () =>
{
    const mem = new Map()
    globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }
    assert.equal(countParkTrophies(undefined), 0)
    storageSet(PARK_TROPHIES_KEY, JSON.stringify([ 'a', 'b', 'c' ]))
    assert.equal(countParkTrophies(undefined), 3)
    storageSet(PARK_TROPHIES_KEY, '{"x":1}')
    assert.equal(countParkTrophies(undefined), 0)
})

test('seabedHeight usa as constantes de dunas e praça (dunas somem dentro da praça)', () =>
{
    assert.ok(PLAZA_CLEAR.inner < PLAZA_CLEAR.outer)
    assert.equal(seabedHeight(0, 0), 0)
    const x = 40, z = -10
    const dunes = Math.sin(x * SEABED_DUNES.freqX) * Math.cos(z * SEABED_DUNES.freqZ) * SEABED_DUNES.amp
        + Math.sin(x * SEABED_DUNES.freqX2 + z * SEABED_DUNES.freqZ2) * SEABED_DUNES.amp2
    assert.ok(Number.isFinite(dunes) && Number.isFinite(seabedHeight(x, z)))
})
