/**
 * Estrada-anel cronológica ("a ilha é a linha do tempo", ver docs/05-Mapas.md).
 * Fonte única: o builder do mapa (scripts/archive/build-map-phase5.mjs) pinta a estrada, a ponte nova e os marcos no
 * minimapa a partir daqui, e o jogo (World/TimelineRoad.js) posiciona os marcos de ano no mesmo traçado.
 * Coordenadas no plano do mundo [x, z] (z positivo = sul no mapa). O anel é fechado (Catmull-Rom).
 */

// Pontos de passagem, no sentido da narrativa. `year` ancora um ano naquele ponto; os anos entre âncoras
// são distribuídos pelo comprimento da estrada. Depois da Máquina do Tempo (2026, "agora") o anel segue
// pelos distritos das Paixões e volta ao Início pela ponte central, fechando o ciclo.
export const RING = [
    { p: [ -46,   8 ], year: 1994, chapter: 'landing' },
    { p: [ -56,  22 ] },
    { p: [ -51,  38 ] },
    { p: [ -40,  36 ] },
    { p: [ -38,  23 ] },
    { p: [ -40,   6 ] },
    { p: [ -42,  -8 ], year: 2016 },
    { p: [ -46, -24 ], year: 2017, chapter: 'career' },
    { p: [ -60, -20 ] },
    { p: [ -72, -16 ], year: 2019, chapter: 'projects' },
    { p: [ -76, -32 ] },
    { p: [ -68, -48 ], year: 2021, chapter: 'lab' },
    { p: [ -58, -60 ] },
    { p: [ -44, -64 ], year: 2022, chapter: 'social' },
    { p: [ -28, -63 ] },
    { p: [ -12, -68 ], year: 2023, chapter: 'altar' },
    { p: [   2, -66 ] },
    { p: [  14, -62 ], year: 2024, chapter: 'achievements' },
    { p: [  24, -58 ] },
    { p: [  33, -55 ] },
    { p: [  43, -51 ] },
    { p: [  54, -48 ], year: 2026, chapter: 'timeMachine' },
    { p: [  58, -28 ] },
    { p: [  54, -10 ] },
    { p: [  60,   6 ] },
    { p: [  56,  22 ] },
    { p: [  44,  34 ] },
    { p: [  28,  38 ] },
    { p: [  18,  26 ] },
    { p: [  16,  12 ] },
    { p: [  20,  -2 ] },
    { p: [  24, -16 ] },
    { p: [  11,  -8 ] },
    { p: [   5,   5 ] },
    { p: [  -2,   8 ] },
    { p: [ -20,  10 ] },
]

// Capítulo "Formação" (1994–2018: Origens + UNICAMP, de data/timeline.js), no lobo sul atrás do Início
export const FORMATION = { x: -47, z: 29, radius: 5.5 }

// Ponte nova entre Conquistas e a Máquina do Tempo (fecha o anel). `yaw` segue a direção da estrada.
export const RING_BRIDGE = { x: 33, z: -55, yaw: Math.atan2(19, 7) }

// Marcos: afastamento lateral do eixo da estrada (m) e primeiro/último ano
export const MARKER_OFFSET = 4.6
export const AREA_CLEARANCE = 8.5
// Retângulos onde um marco atrapalharia (rampa do Salto do Pôr do Sol, ao lado do trecho da Formação)
export const MARKER_KEEP_OUT = [
    { xMin: -38, xMax: -28, zMin: 6, zMax: 27 },
]
export const FIRST_YEAR = 1994
export const LAST_YEAR = 2026

// Catmull-Rom fechado (mesma fórmula do builder) -> pontos densos [x, z]
export const sampleRing = (stepsPerSeg = 12) =>
{
    const pts = RING.map(w => w.p)
    const n = pts.length
    const at = (i) => pts[((i % n) + n) % n]
    const out = []
    const anchors = [] // índice no array denso de cada ponto de passagem
    for(let i = 0; i < n; i++)
    {
        anchors.push(out.length)
        const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2)
        for(let s = 0; s < stepsPerSeg; s++)
        {
            const t = s / stepsPerSeg, t2 = t * t, t3 = t2 * t
            const f = (k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)
            out.push([ f(0), f(1) ])
        }
    }
    out.push(out[0])
    return { points: out, anchors }
}

// Posição, tangente e ano de cada marco (1994…2026), distribuídos por comprimento de arco entre as âncoras
export const computeMarkers = () =>
{
    const { points, anchors } = sampleRing()
    const cum = [ 0 ]
    for(let i = 1; i < points.length; i++)
        cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))

    const pointAt = (s) =>
    {
        let i = 1
        while(i < cum.length - 1 && cum[i] < s) i++
        const a = points[i - 1], b = points[i]
        const t = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1])
        const dx = b[0] - a[0], dz = b[1] - a[1]
        const len = Math.hypot(dx, dz) || 1
        return { x: a[0] + dx * t, z: a[1] + dz * t, tx: dx / len, tz: dz / len }
    }

    // Trechos dentro das praças das áreas não recebem marcos (o centro de cada área é âncora de ano)
    const chapterCenters = RING.filter(w => w.chapter).map(w => w.p)
    const blocked = points.map(([ x, z ], i) =>
    {
        const b = points[Math.min(points.length - 1, i + 1)], a = points[Math.max(0, i - 1)]
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
        const mx = x - (b[1] - a[1]) / len * MARKER_OFFSET
        const mz = z + (b[0] - a[0]) / len * MARKER_OFFSET
        return MARKER_KEEP_OUT.some(r => mx > r.xMin && mx < r.xMax && mz > r.zMin && mz < r.zMax)
            || chapterCenters.some(c => Math.hypot(x - c[0], z - c[1]) < AREA_CLEARANCE)
            || Math.hypot(x - RING_BRIDGE.x, z - RING_BRIDGE.z) < 8 // marco ao lado da ponte cairia na água
    })
    // Comprimento "útil" acumulado (só trechos livres)
    const usable = [ 0 ]
    for(let i = 1; i < points.length; i++)
        usable.push(usable[i - 1] + (blocked[i] || blocked[i - 1] ? 0 : cum[i] - cum[i - 1]))

    // `exit`: em vez do início do trecho bloqueado, devolve a saída dele (usado no primeiro ano, que fica no Início)
    const sAtUsable = (u, exit = false) =>
    {
        let i = 1
        while(i < usable.length - 1 && (exit ? usable[i] <= u : usable[i] < u)) i++
        const span = usable[i] - usable[i - 1]
        const t = span > 0 ? (u - usable[i - 1]) / span : 0
        return cum[i - 1] + (cum[i] - cum[i - 1]) * t
    }

    const yearAnchors = RING
        .map((w, i) => ({ year: w.year, index: anchors[i] }))
        .filter(a => a.year !== undefined)
        .map(a => ({ year: a.year, u: usable[a.index] }))

    const markers = []
    for(let k = 0; k < yearAnchors.length - 1; k++)
    {
        const a = yearAnchors[k], b = yearAnchors[k + 1]
        const isLast = k === yearAnchors.length - 2
        const span = b.year - a.year
        for(let y = a.year; y < b.year || (isLast && y === b.year); y++)
        {
            const s = sAtUsable(a.u + (b.u - a.u) * ((y - a.year) / span), k === 0 && y === a.year)
            const p = pointAt(s)
            // Lado direito de quem segue a narrativa
            const nx = -p.tz, nz = p.tx
            markers.push({ year: y, x: p.x + nx * MARKER_OFFSET, z: p.z + nz * MARKER_OFFSET, rx: p.x, rz: p.z, tx: p.tx, tz: p.tz, s })
        }
    }
    return { markers, length: cum[cum.length - 1], points }
}
