// Verificacoes unitarias da Onda 3 (P3-1): i18n, Events, storage, lang, maths e underwaterLayout
import assert from 'node:assert/strict'
import test from 'node:test'
import { Events } from '../sources/Game/Events.js'
import { storageGet, storageGetJson, storageRemove, storageSet } from '../sources/Game/utilities/storage.js'
import { detectLang, initialLang, LANG_STORAGE_KEY, DEFAULT_LANG } from '../sources/Game/utilities/lang.js'
import { clamp, remap, remapClamp, lerp, smoothstep, safeMod, signedModDelta, smallestAngle, dist, pointInPolygon, circleIntersectsPolygon, segmentCircleIntersection } from '../sources/Game/utilities/maths.js'
import { seabedHeight, sampleTrail, TRAIL, SLOPE, ABYSS } from '../sources/data/underwaterLayout.js'
import langs from '../sources/data/i18n.js'

const placeholders = (s) => [ ...String(s).matchAll(/\{([a-zA-Z0-9_]+)\}/g) ].map(m => m[1]).sort()

test('i18n: todos os idiomas exportados tem as mesmas chaves e placeholders do pt-BR', () =>
{
    const base = langs['pt-BR']
    for(const [ code, dict ] of Object.entries(langs))
    {
        assert.deepEqual(Object.keys(dict).sort(), Object.keys(base).sort(), `chaves de ${code} divergem`)
        for(const key of Object.keys(base))
        {
            assert.equal(typeof dict[key], 'string', `${code}.${key} nao e texto`)
            assert.deepEqual(placeholders(dict[key]), placeholders(base[key]), `placeholders de ${code}.${key} divergem`)
        }
    }
})

test('Events: off() de outro ouvinte dentro de trigger() nao quebra os demais', () =>
{
    const ev = new Events()
    const log = []
    const b = () => log.push('b')
    const a = () => { log.push('a'); ev.off('x', b) }
    const c = () => log.push('c')
    ev.on('x', a).on('x', b).on('x', c)

    ev.trigger('x')
    // b e removido durante o trigger, mas o trigger corrente trabalha sobre uma copia
    assert.deepEqual(log, [ 'a', 'b', 'c' ])
    ev.trigger('x')
    assert.deepEqual(log.slice(3), [ 'a', 'c' ])
})

test('Events: argumentos, off sem callback e nome inexistente', () =>
{
    const ev = new Events()
    const seen = []
    ev.on('y', function(a, b) { seen.push([ a, b, this === ev ]) })
    ev.trigger('y', [ 1, 2 ])
    assert.deepEqual(seen, [ [ 1, 2, true ] ])

    ev.off('y')
    ev.trigger('y', [ 3, 4 ])
    assert.equal(seen.length, 1)
    assert.doesNotThrow(() => ev.off('nada').trigger('nada'))
})

test('storage: set converte para texto, remove apaga e JSON valido e lido', () =>
{
    storageSet('p3_num', 42)
    assert.equal(storageGet('p3_num'), '42')
    assert.equal(storageGetJson('p3_num'), 42)
    storageRemove('p3_num')
    assert.equal(storageGet('p3_num'), null)
    assert.equal(storageGetJson('p3_num', 'fb'), 'fb')
})

test('lang: detectLang segue navigator e initialLang prefere o idioma salvo', () =>
{
    const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
    const setNav = (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true })
    try
    {
        setNav({ languages: [ 'fr-FR', 'en-GB' ] })
        assert.equal(detectLang(), 'en')
        setNav({ languages: [ 'pt-PT' ] })
        assert.equal(detectLang(), 'pt-BR')
        setNav({ languages: [], language: 'de' })
        assert.equal(detectLang(), DEFAULT_LANG)

        setNav({ languages: [ 'pt-BR' ] })
        storageSet(LANG_STORAGE_KEY, 'en')
        assert.equal(initialLang(), 'en')
        storageSet(LANG_STORAGE_KEY, 'xx')
        assert.equal(initialLang(), 'pt-BR')
    }
    finally
    {
        storageRemove(LANG_STORAGE_KEY)
        if(original)
            Object.defineProperty(globalThis, 'navigator', original)
        else
            delete globalThis.navigator
    }
})

test('maths: clamp, remap, lerp, smoothstep e modulos', () =>
{
    assert.equal(clamp(5, 0, 1), 1)
    assert.equal(clamp(-5, 0, 1), 0)
    assert.equal(remap(5, 0, 10, 0, 100), 50)
    assert.equal(remapClamp(20, 0, 10, 0, 100), 100)
    assert.equal(remapClamp(20, 0, 10, 100, 0), 0)
    assert.equal(lerp(0, 10, 0.25), 2.5)
    assert.equal(smoothstep(0, 0, 1), 0)
    assert.equal(smoothstep(1, 0, 1), 1)
    assert.equal(smoothstep(0.5, 0, 1), 0.5)
    assert.equal(safeMod(-1, 10), 9)
    assert.equal(safeMod(11, 10), 1)
    assert.equal(signedModDelta(9, 1, 10), 2)
    assert.equal(signedModDelta(1, 9, 10), -2)
    assert.ok(Math.abs(smallestAngle(0, 3 * Math.PI / 2) + Math.PI / 2) < 1e-9)
    assert.equal(dist({ x: 0, y: 0 }, { x: 3, y: 4 }), 5)
})

test('maths: geometria 2D (poligono, circulo, segmento)', () =>
{
    const square = [ { x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 } ]
    assert.equal(pointInPolygon({ x: 5, y: 5 }, square), true)
    assert.equal(pointInPolygon({ x: 15, y: 5 }, square), false)
    assert.equal(circleIntersectsPolygon({ x: 5, y: 5 }, 1, square), true)
    assert.equal(circleIntersectsPolygon({ x: 12, y: 5 }, 3, square), true)
    assert.equal(circleIntersectsPolygon({ x: 20, y: 5 }, 3, square), false)
    assert.equal(segmentCircleIntersection(-10, 0, 10, 0, 0, 0, 5).length, 2)
    assert.equal(segmentCircleIntersection(-10, 9, 10, 9, 0, 0, 5).length, 0)
})

test('underwaterLayout: trilha, rampa e fundo do mar sao finitos e coerentes', () =>
{
    assert.ok(TRAIL.length > 2)
    for(const [ x, z ] of TRAIL)
        assert.ok(Number.isFinite(x) && Number.isFinite(z))

    const pts = sampleTrail(3.2)
    assert.ok(pts.length > 20)
    for(const [ x, z ] of pts)
        assert.ok(Number.isFinite(x) && Number.isFinite(z))
    assert.deepEqual(pts[0], TRAIL[0])
    assert.ok(sampleTrail(6).length < pts.length)

    // Praca central plana; abismo mais fundo que a chegada
    assert.ok(Math.abs(seabedHeight(0, 0)) < 1e-9)
    assert.ok(seabedHeight(ABYSS.x, ABYSS.z) < seabedHeight(0, 14))
    assert.ok(seabedHeight(0, SLOPE.zEnd) < seabedHeight(0, SLOPE.zStart))
    assert.ok(Number.isFinite(seabedHeight(500, -500)))
})
