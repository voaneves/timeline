// Remove o canto "OnlyFans" da area Social do areas.glb: logo, referencias da mecanica
// de ventiladores (refOnlyFans, refFan), colisor do pedestal (cuboid.049) e a geometria
// do pedestal dentro do Cube.133. Idempotente. Depois rode `node scripts/assets/compress.js static areas` para o -compressed.
import { NodeIO, PropertyType } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { compactPrimitive, prune } from '@gltf-transform/functions'

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const path = 'static/areas/areas.glb'
const doc = await io.read(path)
const social = doc.getRoot().listScenes()[0].listChildren().find(n => n.getName() === 'social')
if(!social) throw new Error('no "social" nao encontrado: o glb mudou, revise o script')
const findIn = (parent, name) => parent?.listChildren().find(n => n.getName() === name)
const disposeTree = (node) => { for(const c of node.listChildren()) disposeTree(c); node.dispose() }

let changed = false

// Nos inteiros
for(const name of [ 'onlyfansPhysicalDynamic', 'refOnlyFans', 'refFan' ])
{
    const node = findIn(social, name)
    if(node) { disposeTree(node); changed = true; console.log(`removed ${name}`) }
}

// Colisor fixo do pedestal (mesmo formato dos cuboid.041..048 dos links)
const collider = findIn(findIn(social, 'physicalFixed.002'), 'cuboid.049')
if(collider) { collider.dispose(); changed = true; console.log('removed cuboid.049') }

// Pedestal visivel: triangulos do Cube.133 inteiramente dentro da caixa do pedestal (espaco local)
const box = { min: [ 12.6, -0.05, -16.0 ], max: [ 14.45, 0.55, -14.15 ] }
const inBox = (v) => v.every((x, k) => x >= box.min[k] && x <= box.max[k])
const pedestalMesh = findIn(social, 'Cube.133')?.getMesh()
if(!pedestalMesh) throw new Error('Cube.133 nao encontrado: o glb mudou, revise o script')
for(const prim of pedestalMesh.listPrimitives())
{
    const pos = prim.getAttribute('POSITION')
    const indices = prim.getIndices()
    if(!indices) throw new Error('Cube.133 sem indices: ajuste o script')
    const src = indices.getArray()
    const kept = []
    const v = [ 0, 0, 0 ]
    for(let t = 0; t < src.length; t += 3)
    {
        const tri = [ src[t], src[t + 1], src[t + 2] ]
        const inside = tri.every(i => inBox(pos.getElement(i, v)))
        if(!inside) kept.push(...tri)
    }
    const removed = (src.length - kept.length) / 3
    if(removed)
    {
        indices.setArray(new src.constructor(kept))
        compactPrimitive(prim)
        changed = true
        console.log(`removed ${removed} pedestal triangles from Cube.133`)
    }
}

if(!changed) { console.log('already removed'); process.exit(0) }

await doc.transform(prune({ keepLeaves: true, keepExtras: true, keepAttributes: true, keepIndices: true, propertyTypes: [ PropertyType.NODE, PropertyType.MESH, PropertyType.PRIMITIVE, PropertyType.ACCESSOR, PropertyType.BUFFER ] }))
await io.write(path, doc)
console.log('done')
