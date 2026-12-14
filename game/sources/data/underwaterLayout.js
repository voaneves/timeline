/**
 * Layout do mundo subaquático ("mais fundo = mais técnico", ver docs/05-Mapas.md). Fonte única para o jogo
 * (World/Underwater/UnderwaterWorld.js e o shader do KelpForest) e para o minimapa
 * (scripts/assets/generate-underwater-map.mjs). Coordenadas [x, z]; z negativo = norte no mapa.
 *
 * - A chegada fica ao sul (rasa, iluminada) e o fundo desce para o norte: as cápsulas de GitOps e Dados
 *   ficam a meia água, WebGPU e OSS mais fundo, e o Abismo das Ruínas é o ponto mais fundo da bacia.
 * - A metade sul, antes deserta, ganha o Jardim de Corais.
 * - Uma trilha luminosa liga chegada → Jardim de Corais → Naufrágio → cápsulas → Abismo.
 */

// Rampa de profundidade: começa ao norte da praça central e aprofunda até `SLOPE_DEPTH` m
export const SLOPE = { zStart: -4, zEnd: -56, depth: 4.5 }

// Abismo das Ruínas (bacia escura no extremo norte)
export const ABYSS = { x: 0, z: -60, radius: 18, core: 5, depth: 6.5 }

// Jardim de Corais (metade sul): clusters extras de coral
export const CORAL_GARDEN = [
    [ -30, 42 ], [ -12, 50 ], [ 8, 44 ], [ 26, 50 ], [ -4, 62 ], [ 38, 34 ],
]

// Trilha luminosa (aberta): chegada → Jardim → oeste → Naufrágio/GitOps → norte → Abismo → leste → Dados
export const TRAIL = [
    [ 0, 14 ], [ -8, 34 ], [ 4, 52 ], [ 22, 42 ], [ 30, 30 ],
    [ 12, 30 ], [ -22, 36 ], [ -40, 20 ], [ -36, 0 ], [ -32, -14 ],
    [ -36, -32 ], [ -28, -46 ], [ -12, -56 ], [ 0, -62 ], [ 14, -56 ],
    [ 28, -46 ], [ 34, -28 ], [ 32, -14 ],
]

const smooth = (a, b, x) =>
{
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
}

// Praça central do fundo do mar: as dunas somem (smoothstep) entre `inner` e `outer` m do centro
export const PLAZA_CLEAR = { inner: 12, outer: 26 }

// Dunas do fundo: dois senos somados (amplitude em m, frequências por m)
export const SEABED_DUNES = {
    amp: 1.1, freqX: 0.075, freqZ: 0.08,
    amp2: 0.7, freqX2: 0.035, freqZ2: 0.045
}

// Altura do fundo do mar (m). O KelpForest replica esta fórmula em TSL; mantenha os dois iguais.
export const seabedHeight = (wx, wz) =>
{
    const r = Math.hypot(wx, wz)
    const plazaClear = smooth(PLAZA_CLEAR.inner, PLAZA_CLEAR.outer, r)

    const dunes = Math.sin(wx * SEABED_DUNES.freqX) * Math.cos(wz * SEABED_DUNES.freqZ) * SEABED_DUNES.amp
        + Math.sin(wx * SEABED_DUNES.freqX2 + wz * SEABED_DUNES.freqZ2) * SEABED_DUNES.amp2

    const tWall = Math.min(1, Math.max(0, (r - 74) / 18))
    const wall = tWall * tWall * 12.0

    const slope = -SLOPE.depth * smooth(SLOPE.zStart, SLOPE.zEnd, wz)
    const abyss = -ABYSS.depth * smooth(ABYSS.radius, ABYSS.core, Math.hypot(wx - ABYSS.x, wz - ABYSS.z))

    return dunes * plazaClear + wall + slope + abyss
}

// Catmull-Rom aberto da trilha, amostrado a cada ~`spacing` m
export const sampleTrail = (spacing = 3.2) =>
{
    const pts = TRAIL
    const n = pts.length
    const at = (i) => pts[Math.max(0, Math.min(n - 1, i))]
    const dense = []
    for(let i = 0; i < n - 1; i++)
    {
        const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2)
        for(let s = 0; s < 16; s++)
        {
            const t = s / 16, t2 = t * t, t3 = t2 * t
            const f = (k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)
            dense.push([ f(0), f(1) ])
        }
    }
    dense.push(pts[n - 1])

    const out = [ dense[0] ]
    let acc = 0
    for(let i = 1; i < dense.length; i++)
    {
        acc += Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1])
        if(acc >= spacing)
        {
            out.push(dense[i])
            acc = 0
        }
    }
    return out
}
