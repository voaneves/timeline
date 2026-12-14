// Social (areas.glb): logos em pedra da marca Timeline (link "Repositório") e do site voaneves.com
// (link "Site") nos pedestais vazios de 180° e 103°, e remoção do pedestal vazio de 25° (cuboid.042).
// Mesmo padrão dos outros logos: placa no plano XY virada para +Z, material `palette`, colisor `cuboid` filho
// com a escala = tamanho total. Idempotente. Depois: node scripts/assets/compress.js static areas
import * as THREE from 'three'
import { NodeIO, PropertyType } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { compactPrimitive, prune } from '@gltf-transform/functions'

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const path = 'static/areas/areas.glb'
const doc = await io.read(path)
const root = doc.getRoot()
const social = root.listScenes()[0].listChildren().find(n => n.getName() === 'social')
if(!social) throw new Error('no "social" nao encontrado')
const findIn = (parent, name) => parent?.listChildren().find(n => n.getName() === name)
const palette = root.listMaterials().find(m => m.getName() === 'palette')
if(!palette) throw new Error('material palette nao encontrado')

// Swatches de static/palette.png (128x4, linha do meio)
const UV = { stone: [ 53.9 / 128, 0.5 ], relief: [ 21.5 / 128, 0.5 ], crimson: [ 77.5 / 128, 0.5 ] }
let changed = false

// --- 1. Pedestal vazio de 25° (colisor + geometria no Cube.133) ---
const fixed = findIn(social, 'physicalFixed.002')
const col042 = findIn(fixed, 'cuboid.042')
if(col042) { col042.dispose(); changed = true; console.log('removed cuboid.042') }
const box = { min: [ 5.9, -0.05, -4.6 ], max: [ 8.25, 0.55, -2.2 ] } // pedestal girado no arco: AABB maior que a peca
const inBox = (v) => v.every((x, k) => x >= box.min[k] && x <= box.max[k])
const cube = findIn(social, 'Cube.133')?.getMesh()
if(!cube) throw new Error('Cube.133 nao encontrado')
for(const prim of cube.listPrimitives())
{
    const pos = prim.getAttribute('POSITION'), src = prim.getIndices().getArray(), kept = [], v = [ 0, 0, 0 ]
    for(let t = 0; t < src.length; t += 3)
    {
        const tri = [ src[t], src[t + 1], src[t + 2] ]
        if(!tri.every(i => inBox(pos.getElement(i, v)))) kept.push(...tri)
    }
    if(kept.length !== src.length)
    {
        prim.getIndices().setArray(new src.constructor(kept))
        compactPrimitive(prim)
        changed = true
        console.log(`removed ${(src.length - kept.length) / 3} pedestal triangles`)
    }
}

// --- 2. Geometria dos logos (SVG 512x512 -> placa de 1,3 m) ---
const S = 1.3 / 512
const sx = (x) => (x - 256) * S
const sy = (y) => -(y - 256) * S
const parts = []
const add = (geometry, uv, z = 0) => { geometry.translate(0, 0, z); parts.push({ geometry: geometry.index ? geometry.toNonIndexed() : geometry, uv }) }
const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.014, bevelSegments: 2, curveSegments: 24 })
const circleShape = (cx, cy, r) => { const s = new THREE.Shape(); s.absarc(cx, cy, r, 0, Math.PI * 2, false); return s }
const rectShape = (x0, y0, x1, y1) => { const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath(); return s }

// Contorno da união "barra-linha do tempo + 4 marcos + haste" do logo (unidades do SVG), amostrado em x
const timelineGlyph = () =>
{
    const marks = [ 141, 201, 256, 316 ], R = 25, barY = 186, barR = 15, barX0 = 141, barX1 = 340
    const half = (x) =>
    {
        let h = (x >= barX0 && x <= barX1) ? barR : 0
        for(const cx of [ barX0, barX1 ]) if(Math.abs(x - cx) <= barR) h = Math.max(h, Math.sqrt(barR * barR - (x - cx) ** 2))
        for(const cx of marks) if(Math.abs(x - cx) <= R) h = Math.max(h, Math.sqrt(R * R - (x - cx) ** 2))
        return h
    }
    const xs = []
    for(let x = barX0 - R; x <= barX1 + barR; x += 1.5) xs.push(Math.min(x, barX1 + barR))
    const top = xs.map(x => [ x, barY - half(x) ])
    const bottom = xs.slice().reverse().map(x =>
    {
        // Haste do T (x 241..271) desce até 336 com ponta arredondada
        if(x >= 241 && x <= 271) return [ x, 336 + Math.sqrt(Math.max(0, 15 * 15 - (x - 256) ** 2)) ]
        return [ x, barY + half(x) ]
    })
    const path = new THREE.Path()
    const pts = [ ...top, ...bottom ]
    path.moveTo(sx(pts[0][0]), sy(pts[0][1]))
    for(const [ x, y ] of pts.slice(1)) path.lineTo(sx(x), sy(y))
    path.closePath()
    return path
}

// Medalhão incrustado: placa frontal de pedra com o glifo gravado (vazado) sobre uma base escura,
// que aparece no fundo da gravação; o "agora" em carmim fica em relevo.
const buildTimeline = () =>
{
    parts.length = 0
    add(extrude(circleShape(0, 0, 248 * S), 0.06), UV.relief, -0.09)                 // base escura
    const front = circleShape(0, 0, 248 * S)
    front.holes.push(timelineGlyph())
    add(extrude(front, 0.07), UV.stone, -0.015)                                        // pedra com o glifo gravado
    add(extrude(circleShape(sx(376), sy(186), 26 * S), 0.035), UV.crimson, 0.07)     // "agora"
}

const buildSite = () =>
{
    parts.length = 0
    const disc = circleShape(0, 0, 256 * S)
    const v = new THREE.Path()
    const pts = [ [ 142, 148 ], [ 214, 148 ], [ 250, 244 ], [ 286, 148 ], [ 358, 148 ], [ 277, 364 ], [ 223, 364 ] ]
    v.moveTo(sx(pts[0][0]), sy(pts[0][1]))
    for(const [ x, y ] of pts.slice(1)) v.lineTo(sx(x), sy(y))
    v.closePath()
    disc.holes.push(v)                                                                 // "V" vazado, como no SVG
    add(extrude(disc, 0.13), UV.stone, -0.075)
    add(extrude(circleShape(sx(340), sy(337), 27 * S), 0.035), UV.crimson, 0.07)      // ponto vermelho
}

const toMesh = (name) =>
{
    const merged = { position: [], normal: [], uv: [] }
    for(const { geometry, uv } of parts)
    {
        geometry.computeVertexNormals()
        const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal')
        for(let i = 0; i < p.count; i++)
        {
            merged.position.push(p.getX(i), p.getY(i), p.getZ(i))
            merged.normal.push(n.getX(i), n.getY(i), n.getZ(i))
            merged.uv.push(uv[0], uv[1])
        }
    }
    const buffer = root.listBuffers()[0]
    const acc = (arr, type) => doc.createAccessor().setType(type).setArray(new Float32Array(arr)).setBuffer(buffer)
    const prim = doc.createPrimitive()
        .setAttribute('POSITION', acc(merged.position, 'VEC3'))
        .setAttribute('NORMAL', acc(merged.normal, 'VEC3'))
        .setAttribute('TEXCOORD_0', acc(merged.uv, 'VEC2'))
        .setMaterial(palette)
    return doc.createMesh(name).addPrimitive(prim)
}

// Pedestais: centro do arco em Cube.133 (-2.95, ·, 3.731) + raio ~7.8; y como os outros logos
const addLogo = (nodeName, build, x, z) =>
{
    const VERSION = 2
    const existing = findIn(social, nodeName)
    if(existing?.getExtras()?.logoVersion === VERSION) return
    build()
    if(existing)
    {
        existing.setMesh(toMesh(nodeName)).setExtras({ logoVersion: VERSION })
        changed = true
        console.log(`rebuilt ${nodeName}`)
        return
    }
    const node = doc.createNode(nodeName).setMesh(toMesh(nodeName)).setTranslation([ x, -1.74, z ]).setExtras({ logoVersion: VERSION })
    const collider = doc.createNode(`cuboid.${nodeName}`).setScale([ 1.3, 1.3, 0.2 ])
    node.addChild(collider)
    social.addChild(node)
    changed = true
    console.log(`added ${nodeName}`)
}
addLogo('timelinePhysicalDynamic', buildTimeline, -2.95 - 7.8, 3.731)
addLogo('sitePhysicalDynamic', buildSite, -2.95 - 1.8, 3.731 - 7.6)

if(!changed) { console.log('already applied'); process.exit(0) }
await doc.transform(prune({ keepLeaves: true, keepExtras: true, keepAttributes: true, keepIndices: true, propertyTypes: [ PropertyType.MESH, PropertyType.PRIMITIVE, PropertyType.ACCESSOR ] }))
await io.write(path, doc)
console.log('done')
