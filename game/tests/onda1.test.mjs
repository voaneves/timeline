// Verificacoes unitarias da Onda 1A (P1-1..P1-6): Events, storage, i18n placeholders/paridade, projects e timeline
import assert from 'node:assert/strict'
import test from 'node:test'
import { Events } from '../sources/Game/Events.js'
import { storageGet, storageGetJson, storageRemove, storageSet } from '../sources/Game/utilities/storage.js'
import { pt, en } from '../sources/data/i18n.js'
import projects from '../sources/data/projects.js'
import timeline from '../sources/data/timeline.js'

test('Events: off() dentro de trigger() nao pula o proximo ouvinte e respeita ordem numerica', () =>
{
    const ev = new Events()
    const log = []

    const first = () =>
    {
        log.push('first-o1')
        ev.off('tick', first)
    }
    const second = () => log.push('second-o1')
    const later = () => log.push('later-o10')
    const earlier = () => log.push('early-o0')

    ev.on('tick', later, 10)
    ev.on('tick', first, 1)
    ev.on('tick', second, 1)
    ev.on('tick', earlier, 0)

    ev.trigger('tick')
    assert.deepEqual(log, [ 'early-o0', 'first-o1', 'second-o1', 'later-o10' ])

    ev.trigger('tick')
    assert.deepEqual(log, [
        'early-o0', 'first-o1', 'second-o1', 'later-o10',
        'early-o0', 'second-o1', 'later-o10'
    ])
})

test('storage: fallback seguro em memoria no Node e protecao contra JSON invalido', () =>
{
    storageSet('onda1_probe', 'ok')
    assert.equal(storageGet('onda1_probe'), 'ok')
    assert.equal(storageGetJson('onda1_probe', 'fallback'), 'fallback')

    storageSet('onda1_json', JSON.stringify({ count: 3 }))
    assert.deepEqual(storageGetJson('onda1_json', null), { count: 3 })

    storageSet('onda1_null', 'null')
    assert.equal(storageGetJson('onda1_null', 'fallback'), null)

    storageRemove('onda1_probe')
    storageRemove('onda1_json')
    storageRemove('onda1_null')
    assert.equal(storageGet('onda1_probe', 'gone'), 'gone')
})

test('i18n: paridade estrita de chaves e {placeholders} entre pt-BR e en', () =>
{
    const ptKeys = Object.keys(pt).sort()
    const enKeys = Object.keys(en).sort()
    assert.deepEqual(ptKeys, enKeys)

    const extractPlaceholders = (s) => [ ...String(s).matchAll(/\{([a-zA-Z0-9_]+)\}/g) ].map(m => m[1]).sort()
    for(const key of ptKeys)
    {
        assert.ok(typeof pt[key] === 'string' && pt[key].length > 0, `pt[${key}] vazio`)
        assert.ok(typeof en[key] === 'string' && en[key].length > 0, `en[${key}] vazio`)
        assert.deepEqual(
            extractPlaceholders(pt[key]),
            extractPlaceholders(en[key]),
            `Placeholders divergem na chave ${key}`
        )
    }
})

test('projects: sem duplicacao de titulo/at e pick() seguro para strings, arrays e i18n', () =>
{
    const pick = (value, lang) =>
        (value === null || typeof value !== 'object' || Array.isArray(value))
            ? value
            : (value[lang] ?? value['pt-BR'])

    for(const project of projects)
    {
        const pickAll = (val) => typeof val === 'string' ? [ val, val ] : [ val['pt-BR'], val.en ]
        for(const atVal of pickAll(project.attributes.at))
        {
            assert.notEqual(
                String(atVal).trim().toLowerCase(),
                project.title.trim().toLowerCase(),
                `${project.title} repete o titulo em attributes.at`
            )
        }
        assert.ok(project.attributes.role)
        assert.ok(project.attributes.with)

        for(const lang of [ 'pt-BR', 'en' ])
        {
            assert.equal(typeof pick(project.title, lang), 'string')
            assert.ok(Array.isArray(pick(project.titleSmall, lang)), `${project.title} titleSmall falhou em ${lang}`)
            assert.ok(Array.isArray(pick(project.attributes.role, lang)), `${project.title} role falhou em ${lang}`)
            assert.equal(typeof pick(project.attributes.at, lang), 'string', `${project.title} at falhou em ${lang}`)
            assert.ok(Array.isArray(pick(project.attributes.with, lang)), `${project.title} with falhou em ${lang}`)
        }
    }
})

test('timeline: cada capitulo possui sign bilíngue com 2 linhas para as placas 3D', () =>
{
    assert.equal(timeline.length, 6)
    for(const chapter of timeline)
    {
        assert.ok(chapter.sign && Array.isArray(chapter.sign['pt-BR']) && chapter.sign['pt-BR'].length === 2, `${chapter.id} sign pt-BR invalido`)
        assert.ok(Array.isArray(chapter.sign.en) && chapter.sign.en.length === 2, `${chapter.id} sign en invalido`)
    }
})
