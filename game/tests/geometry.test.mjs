import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three/webgpu'
import { mergeGeometries as three } from 'three/addons/utils/BufferGeometryUtils.js'
import { mergeGeometries } from '../sources/Game/utilities/geometry.js'

// Compara o helper próprio com o do three (o teste pode importar o `three` comum; o helper não depende de qual módulo)
const same = (a, b) =>
{
    assert.deepEqual(Object.keys(a.attributes), Object.keys(b.attributes))
    for(const name of Object.keys(a.attributes))
    {
        const x = a.attributes[name]
        const y = b.attributes[name]
        assert.equal(x.array.constructor, y.array.constructor)
        assert.equal(x.itemSize, y.itemSize)
        assert.equal(x.normalized, y.normalized)
        assert.deepEqual(Array.from(x.array), Array.from(y.array))
    }
    assert.equal(a.index === null, b.index === null)
    if(a.index)
    {
        assert.equal(a.index.array.constructor, b.index.array.constructor)
        assert.deepEqual(Array.from(a.index.array), Array.from(b.index.array))
    }
    assert.deepEqual(a.groups, b.groups)
}

const make = () => [ new THREE.BoxGeometry(1, 2, 3), new THREE.PlaneGeometry(2, 2), new THREE.BoxGeometry(2, 1, 1).translate(1, 0, 0) ]

test('geometrias indexadas', () => same(mergeGeometries(make()), three(make())))
test('geometrias não indexadas', () => same(mergeGeometries(make().map((g) => g.toNonIndexed())), three(make().map((g) => g.toNonIndexed()))))
test('useGroups', () =>
{
    same(mergeGeometries(make(), true), three(make(), true))
    same(mergeGeometries(make().map((g) => g.toNonIndexed()), true), three(make().map((g) => g.toNonIndexed()), true))
})
test('mais de 65535 vértices usa Uint32', () =>
{
    const big = () => [ new THREE.SphereGeometry(1, 200, 200), new THREE.SphereGeometry(1, 20, 20) ]
    same(mergeGeometries(big()), three(big()))
})
test('atributo extra com itemSize 1 e Uint8 normalizado', () =>
{
    const mk = () => [ 0, 1 ].map(() =>
    {
        const g = new THREE.PlaneGeometry(1, 1)
        g.setAttribute('extra', new THREE.BufferAttribute(new Float32Array(4).fill(2), 1))
        g.setAttribute('rgba', new THREE.BufferAttribute(new Uint8Array(16).fill(7), 4, true))
        return g
    })
    same(mergeGeometries(mk()), three(mk()))
})
test('incompatíveis devolvem null', () =>
{
    const original = console.error
    console.error = () => {}
    try
    {
        assert.equal(mergeGeometries([ new THREE.PlaneGeometry(), new THREE.PlaneGeometry().toNonIndexed() ]), null)
        const a = new THREE.PlaneGeometry()
        a.deleteAttribute('uv')
        assert.equal(mergeGeometries([ new THREE.PlaneGeometry(), a ]), null)
    }
    finally { console.error = original }
})
