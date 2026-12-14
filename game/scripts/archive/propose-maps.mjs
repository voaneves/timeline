// Proposta de layout ("A ilha é a linha do tempo") desenhada sobre os mapas atuais + métricas comparáveis
// às de analyze-maps.mjs. Gera docs/img/maps/surface-proposal.webp e underwater-proposal.webp.
// Uso: node scripts/archive/propose-maps.mjs   (a partir de game/)
import sharp from 'sharp'

const OUT = '../docs/img/maps'
const WORLD = 192, REACH = 16, ROAD_REACH = 7, SPEED = 11
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const px = (p, s) => [ (p[0] / WORLD + 0.5) * s, (p[1] / WORLD + 0.5) * s ]
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;')
const isLand = (r, g, b) => !(b > r + 25 && b >= g - 6)

// Catmull-Rom fechado -> pontos densos (para desenhar e medir a estrada)
const spline = (pts, closed = true, steps = 14) =>
{
    const out = []
    const n = pts.length
    const at = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]
    for(let i = 0; i < (closed ? n : n - 1); i++)
        for(let s = 0; s < steps; s++)
        {
            const t = s / steps, p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2)
            const f = (k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t)
            out.push([ f(0), f(1) ])
        }
    if(closed) out.push(out[0])
    return out
}
const lengthOf = (pts) => pts.slice(1).reduce((s, p, i) => s + dist(p, pts[i]), 0)

const coverage = async(file, pois, road, inside) =>
{
    const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    let land = 0, cov = 0
    const P = Object.values(pois)
    for(let y = 0; y < info.height; y += 2)
        for(let x = 0; x < info.width; x += 2)
        {
            const i = (y * info.width + x) * info.channels
            const w = [ (x / info.width - 0.5) * WORLD, (y / info.height - 0.5) * WORLD ]
            if(!inside(data[i], data[i + 1], data[i + 2], w)) continue
            land++
            if(P.some(p => dist(p, w) <= REACH) || road.some(p => dist(p, w) <= ROAD_REACH)) cov++
        }
    return cov / land * 100
}

// ======================================================================== SUPERFÍCIE
// Anel cronológico: Início (1994) → Formação (lobo sul, hoje vazio) → Carreira → Oficina (Projetos+Lab)
// → Social → Santuário → Conquistas → NOVA PONTE → Máquina do Tempo (2026 · agora, ponto vermelho)
// → Parque das Paixões (5 distritos) → ponte central → volta ao Início. A Máquina do Tempo fecha o ciclo.
const chapters = [
    { n: 'Início', y: '1994', p: [ -46, 8 ] },
    { n: 'Formação', y: '2000–12', p: [ -44, 40 ], novo: true },
    { n: 'Carreira', y: '2012–20', p: [ -46, -24 ] },
    { n: 'Oficina', y: '2018–24', p: [ -70, -32 ], novo: true },
    { n: 'Social', y: '', p: [ -44, -64 ] },
    { n: 'Santuário', y: '', p: [ -12, -68 ] },
    { n: 'Conquistas', y: '', p: [ 14, -62 ] },
    { n: 'Máquina do Tempo', y: '2026 · agora', p: [ 54, -48 ], now: true },
    { n: 'Tech', y: '', p: [ 54, -10 ], d: true },
    { n: 'Negócios', y: '', p: [ 56, 22 ], d: true },
    { n: 'Música', y: '', p: [ 28, 38 ], d: true },
    { n: 'Musculação', y: '', p: [ 16, 12 ], d: true },
    { n: 'Agro', y: '', p: [ 24, -16 ], d: true },
]
const ringWaypoints = [
    [ -46, 8 ], [ -54, 24 ], [ -44, 40 ], [ -30, 34 ], [ -32, 16 ], [ -44, -6 ], [ -46, -24 ], [ -62, -26 ], [ -70, -32 ],
    [ -60, -54 ], [ -44, -64 ], [ -28, -70 ], [ -12, -68 ], [ 2, -66 ], [ 14, -62 ], [ 28, -57 ], [ 42, -52 ], [ 54, -48 ],
    [ 60, -30 ], [ 54, -10 ], [ 60, 8 ], [ 56, 22 ], [ 42, 34 ], [ 28, 38 ], [ 18, 26 ], [ 16, 12 ], [ 22, -2 ], [ 24, -16 ],
    [ 10, 2 ], [ -2, 7 ], [ -22, 9 ],
]
const ring = spline(ringWaypoints)
const ringLen = lengthOf(ring)

const proposalPois = Object.fromEntries([ ...chapters.map(c => [ c.n, c.p ]), [ 'Pista de testes', [ 8, 34 ] ], [ 'Arena Acrobática', [ 39, 12 ] ], [ 'Salto costeiro', [ -33, 15 ] ], [ 'Passagem subaquática', [ -78, 68 ] ] ])
const surfDead = 100 - await coverage('static/ui/map/map-day.webp', proposalPois, ring, (r, g, b) => isLand(r, g, b))

const S = 1024
const path = 'M ' + ring.map(p => px(p, S).map(v => v.toFixed(1)).join(' ')).join(' L ')
// marcos de ano a cada ~1/32 do anel (32 anos: 1994→2026)
let ticks = ''
for(let k = 0; k <= 32; k++)
{
    const idx = Math.round(k / 32 * (ring.length - 1))
    const [ x, y ] = px(ring[idx], S)
    ticks += `<circle cx="${x}" cy="${y}" r="${k % 4 === 0 ? 4 : 2}" fill="#fff3e6"/>`
}
const marks = chapters.map(c =>
{
    const [ x, y ] = px(c.p, S)
    const fill = c.now ? '#d70000' : c.d ? '#ffb27a' : '#fff3e6'
    const r = c.now ? 13 : 8
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#0b0d14" stroke-width="3"/>
        ${c.now ? `<circle cx="${x}" cy="${y}" r="22" fill="none" stroke="#d70000" stroke-width="2" opacity="0.6"/>` : ''}
        <text x="${x + 14}" y="${y - 8}" font-family="Segoe UI, Arial" font-size="15" font-weight="800" fill="#fff" stroke="#0b0d14" stroke-width="4" paint-order="stroke">${esc(c.n)}${c.novo ? ' ✦' : ''}</text>
        ${c.y ? `<text x="${x + 14}" y="${y + 10}" font-family="Segoe UI, Arial" font-size="12" font-weight="700" fill="${c.now ? '#ff6b6b' : '#ffb27a'}" stroke="#0b0d14" stroke-width="3" paint-order="stroke">${esc(c.y)}</text>` : ''}`
}).join('')
const arrow = (a, b, label) =>
{
    const [ x1, y1 ] = px(a, S), [ x2, y2 ] = px(b, S)
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#5eead4" stroke-width="3" stroke-dasharray="6 5" marker-end="url(#ah)"/>
        <text x="${(x1 + x2) / 2 + 6}" y="${(y1 + y2) / 2 - 6}" font-family="Segoe UI, Arial" font-size="12" font-weight="700" fill="#5eead4" stroke="#0b0d14" stroke-width="3" paint-order="stroke">${esc(label)}</text>`
}
const [ bx, by ] = px([ 28, -57 ], S)
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">
    <defs><marker id="ah" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#5eead4"/></marker></defs>
    <rect width="${S}" height="${S}" fill="rgba(11,13,20,0.28)"/>
    <path d="${path}" fill="none" stroke="rgba(11,13,20,0.55)" stroke-width="16" stroke-linejoin="round"/>
    <path d="${path}" fill="none" stroke="#ffb27a" stroke-width="6" stroke-linejoin="round"/>
    ${ticks}
    <rect x="${bx - 22}" y="${by - 8}" width="44" height="16" rx="3" fill="#c0703c" stroke="#fff3e6" stroke-width="2" transform="rotate(20 ${bx} ${by})"/>
    <text x="${bx - 40}" y="${by + 30}" font-family="Segoe UI, Arial" font-size="12" font-weight="800" fill="#fff" stroke="#0b0d14" stroke-width="3" paint-order="stroke">Nova ponte ✦ fecha o anel</text>
    ${arrow([ -72, -16 ], [ -70, -30 ], 'Projetos +')}
    ${arrow([ -68, -48 ], [ -70, -35 ], 'Lab')}
    ${arrow([ -59, -34 ], [ 8, 32 ], 'Mesa de salto → Pista de testes')}
    ${marks}
    <rect x="0" y="0" width="${S}" height="44" fill="rgba(11,13,20,0.82)"/>
    <text x="16" y="29" font-family="Segoe UI, Arial" font-size="18" font-weight="700" fill="#fff">Proposta — a ilha é a linha do tempo: anel de ${ringLen.toFixed(0)} m (~${(ringLen * 1.1 / SPEED / 60).toFixed(1)} min) · terra morta ${surfDead.toFixed(0)}%</text>
</svg>`
await sharp('static/ui/map/map-day.webp').resize(S, S).composite([ { input: Buffer.from(svg) } ]).webp({ quality: 82 }).toFile(`${OUT}/surface-proposal.webp`)

// ======================================================================== SUBAQUÁTICO
// Spawn no centro + anel em espiral descendente: quanto mais fundo, mais técnico (camadas da stack).
// Metade sul (hoje vazia) ganha o Jardim de Corais e o Abismo (ponto mais fundo, cápsula de arquitetura).
const uwPois = {
    'Farol (spawn)': [ 0, 0 ], 'Jardim de Corais': [ -30, 36 ], 'Abismo': [ 28, 40 ], 'Naufrágio': [ -40, 8 ],
    'Cápsula GitOps': [ -36, -24 ], 'Cápsula Dados': [ 36, -20 ], 'Cápsula WebGPU': [ -22, -52 ], 'Cápsula OSS': [ 22, -52 ],
    'Cápsula Arquitetura': [ 4, 56 ], 'Ruínas': [ 0, -40 ], 'Fendas': [ 46, 12 ],
}
const spiral = []
for(let a = 0; a <= Math.PI * 4; a += 0.08) { const r = 14 + a * 7.2; spiral.push([ Math.cos(a) * Math.min(r, 62), Math.sin(a) * Math.min(r, 62) ]) }
const uwDead = 100 - await coverage('static/ui/map/map-underwater.webp', uwPois, spiral, (r, g, b, w) => Math.hypot(w[0], w[1]) <= 72)
const upath = 'M ' + spiral.map(p => px(p, S).map(v => v.toFixed(1)).join(' ')).join(' L ')
const umarks = Object.entries(uwPois).map(([ n, p ]) =>
{
    const [ x, y ] = px(p, S)
    const novo = [ 'Jardim de Corais', 'Abismo', 'Cápsula Arquitetura' ].includes(n)
    return `<circle cx="${x}" cy="${y}" r="7" fill="${novo ? '#ffb27a' : '#fff3e6'}" stroke="#0b0d14" stroke-width="3"/>
        <text x="${x + 12}" y="${y - 7}" font-family="Segoe UI, Arial" font-size="14" font-weight="800" fill="#fff" stroke="#0b0d14" stroke-width="4" paint-order="stroke">${esc(n)}${novo ? ' ✦' : ''}</text>`
}).join('')
const usvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">
    <rect width="${S}" height="${S}" fill="rgba(11,13,20,0.25)"/>
    <path d="${upath}" fill="none" stroke="rgba(11,13,20,0.5)" stroke-width="14"/>
    <path d="${upath}" fill="none" stroke="#5eead4" stroke-width="5" stroke-dasharray="14 8"/>
    ${umarks}
    <rect x="0" y="0" width="${S}" height="44" fill="rgba(11,13,20,0.82)"/>
    <text x="16" y="29" font-family="Segoe UI, Arial" font-size="18" font-weight="700" fill="#fff">Proposta — espiral descendente (mais fundo = mais técnico) · bacia sem conteúdo ${uwDead.toFixed(0)}%</text>
</svg>`
await sharp('static/ui/map/map-underwater.webp').resize(S, S).composite([ { input: Buffer.from(usvg) } ]).webp({ quality: 82 }).toFile(`${OUT}/underwater-proposal.webp`)

console.log(`Superfície proposta: anel ${ringLen.toFixed(0)} m (~${(ringLen * 1.1 / SPEED / 60).toFixed(1)} min), terra morta ${surfDead.toFixed(1)}%`)
console.log(`Subaquático proposto: espiral ${lengthOf(spiral).toFixed(0)} m, bacia sem conteúdo ${uwDead.toFixed(1)}%`)
