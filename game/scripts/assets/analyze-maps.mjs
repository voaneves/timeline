// Análise quantitativa dos mapas (superfície e subaquático): cobertura de conteúdo, zonas mortas,
// distâncias e tempos de percurso. Gera métricas no console e imagens anotadas em docs/img/maps/.
// Uso: node scripts/assets/analyze-maps.mjs           (a partir de game/) — layout de antes, imagens *-coverage.webp
//      node scripts/assets/analyze-maps.mjs --built   — layout construído (anel, Formação, Jardim de Corais…),
//                                                 com a estrada/trilha contando como cobertura (raio 7 m), imagens *-built.webp
import sharp from 'sharp'
import fs from 'node:fs'
import { computeMarkers, FORMATION } from '../../sources/data/timelineRoad.js'
import { ABYSS, CORAL_GARDEN, sampleTrail } from '../../sources/data/underwaterLayout.js'

const BUILT = process.argv.includes('--built')
const ROAD_REACH = 7

const OUT = '../docs/img/maps'
fs.mkdirSync(OUT, { recursive: true })
const WORLD = 192          // terreno e bacia subaquática: 192 x 192 m, centrados na origem
const REACH = 16           // raio (m) em que um ponto de interesse "ocupa" o espaço
const SPEED = 11           // m/s de cruzeiro medidos dirigindo (≈ 21 m em 2 s com aceleração)
const PATH_FACTOR = 1.3    // estradas não são retas

// ---------------------------------------------------------------- Pontos de interesse
const AREAS = {
    'Início': [ -46, 8 ], 'Carreira': [ -46, -24 ], 'Projetos': [ -72, -16 ], 'Lab & Dados': [ -68, -48 ],
    'Social': [ -44, -64 ], 'Santuário': [ -12, -68 ], 'Conquistas': [ 14, -62 ], 'Máquina do Tempo': [ 54, -48 ],
    'Parque (hub)': [ 36, 10 ],
}
const DISTRICTS = { 'Agro': [ 24, -16 ], 'Tech': [ 54, -10 ], 'Negócios': [ 56, 22 ], 'Música': [ 28, 38 ], 'Musculação': [ 16, 12 ] }
const STUNTS = { 'Salto duplo': [ 39, 10 ], 'Rampa norte': [ 39, 18.6 ], 'Mesa (tabletop)': [ -59, -34 ], 'Salto costeiro': [ -33, 15 ] }
const EXTRA = { 'Passagem subaquática': [ -78, 68 ] }
const SURFACE_POI = BUILT
    ? { ...AREAS, ...DISTRICTS, ...STUNTS, 'Mesa (tabletop)': [ 39, -13 ], 'Formação': [ FORMATION.x, FORMATION.z ], ...EXTRA }
    : { ...AREAS, ...DISTRICTS, ...STUNTS, ...EXTRA }
// Estrada-anel e trilha subaquática: trechos com propósito (mesmo critério da proposta)
const ROAD = BUILT ? computeMarkers().points : []

const UW = {
    'Farol (spawn)': [ 0, 24 ], 'Cápsula GitOps': [ -32, -10 ], 'Cápsula Dados': [ 32, -12 ], 'Cápsula WebGPU': [ -28, -48 ], 'Cápsula OSS': [ 28, -48 ],
    'Naufrágio': [ -36, -4 ], 'Arco central': [ 0, -28 ], 'Arco oeste': [ -38, -32 ], 'Arco leste': [ 36, 18 ],
    'Ruínas': [ -4, -60 ], 'Fendas': [ 34, -4 ],
}
const UW_RINGS = [ [ -14, 2 ], [ -28, -20 ], [ -16, -42 ], [ 0, -56 ], [ 18, -42 ], [ 30, -20 ], [ 22, 4 ], [ 8, 10 ] ]
const UW_POI = {
    ...UW, ...Object.fromEntries(UW_RINGS.map((p, i) => [ `Argola ${i + 1}`, p ])),
    ...(BUILT ? { 'Abismo': [ ABYSS.x, ABYSS.z ], ...Object.fromEntries(CORAL_GARDEN.map((p, i) => [ `Coral ${i + 1}`, p ])) } : {}),
}
const UW_TRAIL = BUILT ? sampleTrail(3.2) : []

// ---------------------------------------------------------------- Utilidades
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const toPx = (p, size) => [ (p[0] / WORLD + 0.5) * size, (p[1] / WORLD + 0.5) * size ]
const fmt = (n, d = 0) => n.toFixed(d)
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')

const loadRaw = async(path) => sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true })

const isWaterSurface = (r, g, b) => b > r + 25 && b >= g - 6     // azul/turquesa do oceano
const isLand = (r, g, b) => !isWaterSurface(r, g, b)

const coverage = (raw, info, pois, landTest, road = []) =>
{
    const { width, height, channels } = info
    const mask = new Uint8Array(width * height) // 0 = água, 1 = terra coberta, 2 = terra morta
    let land = 0, covered = 0
    const pts = Object.values(pois)
    const half = { west: { land: 0, covered: 0 }, east: { land: 0, covered: 0 } }
    for(let y = 0; y < height; y++)
        for(let x = 0; x < width; x++)
        {
            const i = (y * width + x) * channels
            if(!landTest(raw[i], raw[i + 1], raw[i + 2], x, y, width))
                continue
            const w = [ (x / width - 0.5) * WORLD, (y / height - 0.5) * WORLD ]
            const near = pts.some(p => dist(p, w) <= REACH) || road.some(p => dist(p, w) <= ROAD_REACH)
            land++
            const side = w[0] < -2 ? half.west : half.east
            side.land++
            if(near) { covered++; side.covered++; mask[y * width + x] = 1 }
            else mask[y * width + x] = 2
        }
    const m2 = (px) => px * (WORLD / width) ** 2
    return { mask, landM2: m2(land), coveredPct: covered / land * 100, half: { west: { m2: m2(half.west.land), pct: half.west.covered / half.west.land * 100 }, east: { m2: m2(half.east.land), pct: half.east.covered / half.east.land * 100 } } }
}

const nearestNeighbors = (pois) =>
{
    const e = Object.entries(pois)
    return e.map(([ n, p ]) =>
    {
        let best = Infinity, who = ''
        for(const [ n2, p2 ] of e) if(n2 !== n && dist(p, p2) < best) { best = dist(p, p2); who = n2 }
        return { n, best, who }
    })
}

const overlaySvg = (size, pois, mask, maskSize, title, extraSvg = '') =>
{
    // zonas mortas em vermelho translúcido (máscara reduzida para o tamanho final)
    const s = size / maskSize
    let dead = ''
    for(let y = 0; y < maskSize; y += 4)
        for(let x = 0; x < maskSize; x += 4)
            if(mask[y * maskSize + x] === 2)
                dead += `<rect x="${x * s}" y="${y * s}" width="${4 * s + 0.5}" height="${4 * s + 0.5}"/>`
    const circles = Object.entries(pois).map(([ n, p ]) =>
    {
        const [ x, y ] = toPx(p, size)
        return `<circle cx="${x}" cy="${y}" r="${REACH / WORLD * size}" fill="rgba(94,234,212,0.16)" stroke="rgba(94,234,212,0.9)" stroke-width="1.5"/>
                <circle cx="${x}" cy="${y}" r="4" fill="#fff"/>
                <text x="${x + 8}" y="${y - 6}" font-family="Segoe UI, Arial" font-size="13" font-weight="700" fill="#fff" stroke="#0b0d14" stroke-width="3" paint-order="stroke">${esc(n)}</text>`
    }).join('')
    return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
        <g fill="rgba(255,64,64,0.34)">${dead}</g>${extraSvg}${circles}
        <rect x="0" y="0" width="${size}" height="44" fill="rgba(11,13,20,0.78)"/>
        <text x="16" y="29" font-family="Segoe UI, Arial" font-size="18" font-weight="700" fill="#fff">${esc(title)}</text></svg>`)
}

// ---------------------------------------------------------------- Superfície
const surf = await loadRaw('static/ui/map/map-day.webp')
const S = coverage(surf.data, surf.info, SURFACE_POI, isLand, ROAD)
const order = [ 'Início', 'Carreira', 'Projetos', 'Lab & Dados', 'Social', 'Santuário', 'Conquistas', 'Máquina do Tempo', 'Parque (hub)' ]
let tour = 0
const legs = []
for(let i = 1; i < order.length; i++) { const d = dist(AREAS[order[i - 1]], AREAS[order[i]]); tour += d; legs.push(`${order[i - 1]} → ${order[i]}: ${fmt(d)} m (~${fmt(d * PATH_FACTOR / SPEED)} s)`) }

console.log('=== SUPERFÍCIE ===')
console.log(`Terra: ${fmt(S.landM2)} m² · coberta por conteúdo (≤${REACH} m): ${fmt(S.coveredPct, 1)}%`)
console.log(`Oeste: ${fmt(S.half.west.m2)} m² · ${fmt(S.half.west.pct, 1)}% coberta · áreas principais: ${Object.values(AREAS).filter(p => p[0] < -2).length}`)
console.log(`Leste: ${fmt(S.half.east.m2)} m² · ${fmt(S.half.east.pct, 1)}% coberta · áreas principais: ${Object.values(AREAS).filter(p => p[0] >= -2).length}${BUILT ? ' + 5 distritos com pin' : ' (+5 distritos sem pin no mapa)'}`)
console.log(`Percurso narrativo (9 áreas): ${fmt(tour)} m em linha reta · ~${fmt(tour * PATH_FACTOR / SPEED / 60, 1)} min dirigindo`)
legs.forEach(l => console.log('  ' + l))
console.log('Vizinho mais próximo (áreas principais):')
nearestNeighbors(AREAS).sort((a, b) => a.best - b.best).forEach(({ n, best, who }) => console.log(`  ${n.padEnd(17)} ${fmt(best).padStart(3)} m  (${who})`))

const surfSize = 1024
await sharp('static/ui/map/map-day.webp').resize(surfSize, surfSize)
    .composite([ { input: overlaySvg(surfSize, SURFACE_POI, S.mask, surf.info.width, `Superfície — conteúdo a ≤${REACH} m (verde) e terra sem conteúdo (vermelho): ${fmt(100 - S.coveredPct)}% morta`) } ])
    .webp({ quality: 82 }).toFile(`${OUT}/surface-${BUILT ? 'built' : 'coverage'}.webp`)

// ---------------------------------------------------------------- Subaquático
const uw = await loadRaw('static/ui/map/map-underwater.webp')
// "terra" navegável = dentro da bacia (r ≤ 72 m)
const inBasin = (r, g, b, x, y, w) => Math.hypot((x / w - 0.5) * WORLD, (y / w - 0.5) * WORLD) <= 72
const U = coverage(uw.data, uw.info, UW_POI, inBasin, UW_TRAIL)
console.log('\n=== SUBAQUÁTICO ===')
console.log(`Bacia navegável: ${fmt(U.landM2)} m² · coberta (≤${REACH} m): ${fmt(U.coveredPct, 1)}% · norte (z<0) concentra ${Object.values(UW_POI).filter(p => p[1] < 0).length}/${Object.keys(UW_POI).length} pontos`)
const ringLoop = UW_RINGS.reduce((s, p, i) => s + dist(p, UW_RINGS[(i + 1) % UW_RINGS.length]), 0)
console.log(`Circuito de argolas: ${fmt(ringLoop)} m (~${fmt(ringLoop * PATH_FACTOR / 7)} s a 7 m/s)`)
await sharp('static/ui/map/map-underwater.webp').resize(surfSize, surfSize)
    .composite([ { input: overlaySvg(surfSize, UW_POI, U.mask, uw.info.width, `Subaquático — bacia sem conteúdo: ${fmt(100 - U.coveredPct)}%`) } ])
    .webp({ quality: 82 }).toFile(`${OUT}/underwater-${BUILT ? 'built' : 'coverage'}.webp`)

if(BUILT)
{
    const { markers, length } = computeMarkers()
    console.log(`\nAnel cronológico: ${fmt(length)} m (~${fmt(length * PATH_FACTOR / SPEED / 60, 1)} min a ${SPEED} m/s) · ${markers.length} marcos (${markers[0].year}–${markers[markers.length - 1].year})`)
}
console.log(`\nImagens: ${OUT}/surface-${BUILT ? 'built' : 'coverage'}.webp, ${OUT}/underwater-${BUILT ? 'built' : 'coverage'}.webp`)
