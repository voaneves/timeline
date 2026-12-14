// P3-3 (V-19): contador de capitulos lidos nao conta duplicados nem indices invalidos
import assert from 'node:assert/strict'
import test from 'node:test'
import { sanitizeVisitedChapters } from '../sources/Game/utilities/chapters.js'

test('sanitizeVisitedChapters: ignora duplicados, fora do intervalo e nao inteiros', () =>
{
    assert.equal(sanitizeVisitedChapters([ 0, 0, 1, 1, 2, 9, -1, '3', 1.5, null ], 6).size, 3)
    assert.equal(sanitizeVisitedChapters([ 0, 1, 2, 3, 4, 5 ], 6).size, 6)
    assert.equal(sanitizeVisitedChapters(null, 6).size, 0)
    assert.equal(sanitizeVisitedChapters({}, 6).size, 0)
})
