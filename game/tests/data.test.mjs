// Integridade do conteudo: erros que o build nao acusa e so apareceriam jogando
import assert from 'node:assert/strict'
import test from 'node:test'
import projects from '../sources/data/projects.js'
import social from '../sources/data/social.js'
import timeline from '../sources/data/timeline.js'
import yearFacts from '../sources/data/yearFacts.js'
import { computeMarkers, FIRST_YEAR, LAST_YEAR } from '../sources/data/timelineRoad.js'

const isHttps = (url) => new URL(url).protocol === 'https:'

test('social: um pedestal por item, dentro do arco, com destino', () =>
{
    const pedestals = social.map((item) => item.pedestal)
    assert.equal(new Set(pedestals).size, pedestals.length, 'pedestal repetido')

    for(const item of social)
    {
        assert.ok(Number.isInteger(item.pedestal) && item.pedestal >= 0 && item.pedestal <= 7 && item.pedestal !== 1, `${item.name}: pedestal`)
        assert.ok(item.modal || isHttps(item.url), `${item.name}: sem destino`)
    }
})

test('projetos: links https', () =>
{
    for(const item of projects)
        assert.ok(isHttps(item.url), item.title)
})

test('capitulos: pt-BR e en completos e periodos validos', () =>
{
    for(const chapter of timeline)
    {
        for(const lang of [ 'pt-BR', 'en' ])
        {
            assert.ok(chapter.title[lang], `${chapter.id}: title ${lang}`)
            assert.ok(chapter.subtitle[lang], `${chapter.id}: subtitle ${lang}`)
        }
        assert.equal(chapter.highlights['pt-BR'].length, chapter.highlights.en.length, `${chapter.id}: highlights`)
        assert.ok(chapter.to === null || chapter.from <= chapter.to, `${chapter.id}: periodo`)
    }
})

test('fatos por ano: bilingues, dentro da estrada e cobrindo os destaques datados', () =>
{
    for(const [ year, facts ] of Object.entries(yearFacts))
    {
        assert.ok(Number(year) >= FIRST_YEAR && Number(year) <= LAST_YEAR, year)
        for(const fact of facts)
            assert.ok(fact['pt-BR'] && fact.en, year)
    }

    for(const chapter of timeline)
    {
        for(const highlight of chapter.highlights['pt-BR'])
        {
            const year = highlight.match(/^(\d{4}) /)?.[1]
            if(year)
                assert.ok(yearFacts[year], `${chapter.id}: ${year} sem fato no marco`)
        }
    }
})

test('estrada-anel: um marco por ano, em ordem', () =>
{
    const years = computeMarkers().markers.map((marker) => marker.year)
    assert.deepEqual(years, Array.from({ length: LAST_YEAR - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i))
})
