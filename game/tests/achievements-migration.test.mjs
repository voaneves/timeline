// Fusao do Lab na Oficina: o progresso salvo nao pode virar credito falso nem se perder
import assert from 'node:assert/strict'
import test from 'node:test'
import { migrateAchievements } from '../sources/data/achievementsMigration.js'
import { AREA_IDS } from '../sources/data/areas.js'
import projects from '../sources/data/projects.js'

const OLD_AREAS = [ 'achievements', 'altar', 'career', 'circuit', 'lab', 'landing', 'projects', 'social', 'timeMachine' ]
const OLD_LAB = [ 'DTCG Contrast · OKLCH', 'Snake Arena · DQN', 'JS Games · PWA', 'Meu Poupig · Finanças', 'Timeline 3D · Código-Fonte', 'Código Aberto · GitHub' ]

test('a area lab sai da conta de areas visitadas', () =>
{
    const { data, changed } = migrateAchievements({ areas: OLD_AREAS }, AREA_IDS)
    assert.equal(changed, true)
    assert.equal(data.areas.length, AREA_IDS.length)

    const partial = migrateAchievements({ areas: [ 'lab', 'career' ] }, AREA_IDS)
    assert.deepEqual(partial.data.areas, [ 'career' ])
})

test('itens vistos no Lab contam como projetos, sem repetir', () =>
{
    const { data } = migrateAchievements({ lab: OLD_LAB, projects: [ 'snake-arena', 'xbox-sales' ] }, AREA_IDS)
    assert.equal(data.lab, undefined)
    assert.equal(new Set(data.projects).size, data.projects.length)
    assert.equal(data.projects.length, 7)

    // Todo titulo de destino existe entre os projetos
    const titles = new Set(projects.map((project) => project.title))
    for(const title of migrateAchievements({ lab: OLD_LAB }, AREA_IDS).data.projects)
        assert.ok(titles.has(title), title)
})

test('sem nada do Lab, nada muda e chaves desconhecidas ficam', () =>
{
    const saved = { areas: [ 'career' ], honk: 3, algo: [ 'x' ] }
    const { data, changed } = migrateAchievements(saved, AREA_IDS)
    assert.equal(changed, false)
    assert.deepEqual(data, saved)
})

test('save corrompido nao quebra', () =>
{
    for(const saved of [ {}, { lab: 4 }, { lab: [ 'constructor', null ] }, { areas: 'lab' }, { projects: 3, lab: OLD_LAB.slice(0, 1) } ])
        assert.doesNotThrow(() => migrateAchievements(saved, AREA_IDS))

    assert.equal(migrateAchievements({ lab: [ 'constructor' ] }, AREA_IDS).data.projects, undefined)
})
