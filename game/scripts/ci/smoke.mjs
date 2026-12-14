// Confere o site publicado: e o commit esperado, as paginas e os arquivos delas respondem.
// Uso: node scripts/ci/smoke.mjs <url> [sha]
const base = new URL(process.argv[2].replace(/\/?$/, '/'))
const sha = process.argv[3]

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// A consulta unica fura o cache da CDN. Erro de rede ou resposta passageira logo apos o deploy nao
// pode virar alarme: tenta tres vezes antes de devolver a falha
const get = async (path) =>
{
    for(let attempt = 1; ; attempt++)
    {
        try
        {
            const response = await fetch(new URL(`${path}?smoke=${Date.now()}`, base), { redirect: 'follow', signal: AbortSignal.timeout(30_000) })
            if(response.ok || attempt === 3)
                return response
        }
        catch(error)
        {
            if(attempt === 3)
                throw error
        }
        await sleep(attempt * 5_000)
    }
}

const fail = (message) =>
{
    console.error(`FALHA: ${message}`)
    process.exit(1)
}

if(sha)
{
    let live = null
    for(let attempt = 0; attempt < 30 && live !== sha; attempt++)
    {
        if(attempt)
            await sleep(10_000)
        const response = await get('version.json').catch(() => null)
        live = response?.ok ? (await response.json().catch(() => ({}))).sha : null
    }
    if(live !== sha)
        fail(`o site no ar esta em ${live ?? 'um build sem version.json'}, esperado ${sha}`)
}

for(const page of [ '', 'texto.html' ])
{
    const response = await get(page)
    if(!response.ok)
        fail(`${page || 'index'}: HTTP ${response.status}`)

    const html = await response.text()
    const assets = [ ...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g) ].map((match) => match[1])
    if(!assets.length)
        fail(`${page || 'index'}: sem assets do build (outra origem publicando?)`)

    for(const asset of assets)
    {
        const status = (await get(asset)).status
        if(status !== 200)
            fail(`${asset}: HTTP ${status}`)
    }
    console.log(`ok ${page || 'index'} (${assets.length} assets)`)
}

for(const path of [ 'areas/areas-compressed.glb', 'worker.min.js', 'favicons/site.webmanifest' ])
{
    const status = (await get(path)).status
    if(status !== 200)
        fail(`${path}: HTTP ${status}`)
    console.log(`ok ${path}`)
}
