// Verificacoes da Onda 0 (P0): i18n, Viewport e respawns em terreno plano
import assert from 'node:assert/strict'
import test from 'node:test'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import draco3d from 'draco3dgltf'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pt, en } from '../sources/data/i18n.js'
import { Viewport } from '../sources/Game/Viewport.js'

test('i18n: paridade completa entre pt-BR e en', () =>
{
    const ptKeys = Object.keys(pt).sort()
    const enKeys = Object.keys(en).sort()
    assert.deepEqual(ptKeys, enKeys)
    for(const key of ptKeys)
    {
        assert.ok(typeof pt[key] === 'string' && pt[key].length > 0, `pt[${key}] vazio`)
        assert.ok(typeof en[key] === 'string' && en[key].length > 0, `en[${key}] vazio`)
    }
})

test('i18n: toda chave literal do HTML e do código existe no dicionário', () =>
{
    const sources = new URL('../sources/', import.meta.url)
    const used = new Map()
    const html = readFileSync(new URL('index.html', sources), 'utf8')
    for(const match of html.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g))
        used.set(match[1], 'index.html')

    // Chaves montadas em tempo de execução (`${base}.touch`) ficam de fora: só as literais
    const walk = (dir) =>
    {
        for(const entry of readdirSync(dir, { withFileTypes: true }))
        {
            const path = join(dir, entry.name)
            if(entry.isDirectory())
                walk(path)
            else if(entry.isFile() && path.endsWith('.js'))
                for(const match of readFileSync(path, 'utf8').matchAll(/\bt\(\s*'([a-z][\w.]+)'/g))
                    used.set(match[1], path)
        }
    }
    walk(fileURLToPath(new URL('Game', sources)))

    assert.ok(used.size > 100, `poucas chaves achadas (${used.size}): o padrão de busca quebrou?`)
    const missing = [...used].filter(([key]) => !Object.hasOwn(pt, key)).map(([key, where]) => `${key} (${where})`)
    assert.deepEqual(missing, [])
})

test('Viewport: protege contra dimensao zero ou extrema sem NaN', () =>
{
    const prevAdd = globalThis.addEventListener
    const prevWindow = globalThis.window
    globalThis.addEventListener = () => {}
    globalThis.window = { devicePixelRatio: 2 }

    try
    {
        const bounds = { width: 0, height: 0 }
        const vp = new Viewport({ getBoundingClientRect: () => bounds })
        assert.equal(vp.width, 1)
        assert.equal(vp.height, 1)
        assert.equal(vp.ratio, 1)
        assert.ok(Number.isFinite(vp.ratio))

        bounds.width = 20
        bounds.height = 900
        vp.measure()
        assert.equal(vp.width, 20)
        assert.equal(vp.height, 900)
        assert.equal(vp.ratio, 0.35)

        bounds.width = 4000
        bounds.height = 100
        vp.measure()
        assert.equal(vp.ratio, 4)
    }
    finally
    {
        globalThis.addEventListener = prevAdd
        globalThis.window = prevWindow
    }
})

test('respawns: todos os spawns em respawnsReferences.glb caem em terreno seco e plano', async () =>
{
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
        'draco3d.decoder': await draco3d.createDecoderModule(),
    })

    const tDoc = await io.read('static/terrain/terrain.glb')
    const posArr = tDoc.getRoot().listMeshes()[0].listPrimitives()[0].getAttribute('POSITION').getArray()
    const N = 129
    const grid = new Float32Array(N * N)
    for(let i = 0; i < posArr.length / 3; i++)
    {
        const ix = Math.round(((posArr[i * 3] / 192) + 0.5) * (N - 1))
        const iz = Math.round(((posArr[i * 3 + 2] / 192) + 0.5) * (N - 1))
        grid[iz * N + ix] = posArr[i * 3 + 1]
    }
    const terrainY = (wx, wz) =>
    {
        const fx = ((wx / 192) + 0.5) * (N - 1)
        const fz = ((wz / 192) + 0.5) * (N - 1)
        const ix = Math.max(0, Math.min(N - 2, Math.floor(fx)))
        const iz = Math.max(0, Math.min(N - 2, Math.floor(fz)))
        const tx = fx - ix
        const tz = fz - iz
        return (grid[iz * N + ix] * (1 - tx) + grid[iz * N + ix + 1] * tx) * (1 - tz) +
            (grid[(iz + 1) * N + ix] * (1 - tx) + grid[(iz + 1) * N + ix + 1] * tx) * tz
    }

    const respDoc = await io.read('static/respawns/respawnsReferences.glb')
    for(const node of respDoc.getRoot().listScenes()[0].listChildren())
    {
        const name = node.getName()
        const [ x, , z ] = node.getTranslation()
        const y = terrainY(x, z)
        assert.ok(y >= -0.01, `${name} na agua/declive: y=${y}`)
        for(const [ dx, dz ] of [ [ 2, 0 ], [ -2, 0 ], [ 0, 2 ], [ 0, -2 ] ])
        {
            const slope = Math.abs(terrainY(x + dx, z + dz) - y) / 2
            assert.ok(slope < 0.03, `${name} inclinado (${slope})`)
        }
    }
})
