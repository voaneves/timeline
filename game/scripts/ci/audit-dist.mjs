// Auditoria automatizada de producao (Gate G6):
// Sobe vite preview em dist/, verifica todos os assets referenciados (0 HTTP 404),
// audita strings legadas/ocultistas em sources/, e reporta o peso final de dist/.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { execSync, spawn } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'
import projectsData from '../../sources/data/projects.js'
import i18nDict from '../../sources/data/i18n.js'

const gameDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const sourcesDir = join(gameDir, 'sources')
const distDir = join(gameDir, 'dist')

function walk(dir, out = [])
{
    if(!existsSync(dir))
        return out
    for(const entry of readdirSync(dir, { withFileTypes: true }))
    {
        const full = join(dir, entry.name)
        if(entry.isDirectory())
            walk(full, out)
        else
            out.push(full)
    }
    return out
}

function collectRuntimeAssetUrls(env)
{
    // Mesmo padrão do vite.config.js no modo production
    const compressed = env.VITE_COMPRESSED !== '0' && env.VITE_COMPRESSED !== 'false'
    const compressedModels = compressed || env.VITE_COMPRESSED_MODELS !== '0'
    const compressedModelSuffix = compressedModels ? '-compressed' : ''
    const compressedTextureExtension = compressed ? 'ktx' : 'png'

    const urls = new Set()

    // 1. Template literals do Game.js
    const gameJs = readFileSync(join(sourcesDir, 'Game', 'Game.js'), 'utf8')
    const tmplRegex = /`([^`]+)`/g
    for(const m of gameJs.matchAll(tmplRegex))
    {
        let raw = m[1]
            .replaceAll('${compressedModelSuffix}', compressedModelSuffix)
            .replaceAll('${compressedTextureExtension}', compressedTextureExtension)
            .replaceAll('${cb}', '')
        if(/\.(glb|png|ktx|webp)(\?|$)/i.test(raw) && !raw.includes('${'))
            urls.add(raw.split('?')[0])
    }

    // 2. KonamiCode.js
    urls.add(`vehicle/oldSchool${compressedModelSuffix}.glb`)
    urls.add(`vehicle/default${compressedModelSuffix}.glb`)

    // 3. Imagens dos projetos
    const imgExt = compressed ? 'ktx' : 'png'
    for(const p of projectsData)
    {
        for(const img of p.images || [])
            urls.add(`projects/images/${img.replace(/\.(ktx|png)$/, '')}.${imgExt}`)
    }

    // 4. Rótulos da abertura + mapa + quiosque da Landing
    for(const label of [ 'mouseKeyboard', 'touch', 'gamepadXbox', 'gamepadPlaystation' ])
        urls.add(`intro/${label}Label.${imgExt}`)
    for(const mapUrl of [ 'ui/map/map-day.webp', 'ui/map/map-night.webp', 'ui/map/map-underwater.webp' ])
        urls.add(mapUrl)

    // 4a. Transcoder das texturas KTX2 (ktx2TranscoderPlugin do vite.config.js, pedido por ResourcesLoader.initKtx2)
    if(compressed)
    {
        urls.add('basis/ktx2-worker.js')
        urls.add('basis/basis_transcoder.wasm')
    }

    // 5. Sounds referenced in Audio.js, OceanPassage, WorldManager, UnderwaterWorld e Areas
    const codeFiles = walk(sourcesDir).filter(f => f.endsWith('.js'))
    const soundRegex = /['"](sounds\/[^'"`]+\.mp3)['"]/g
    for(const f of codeFiles)
    {
        const text = readFileSync(f, 'utf8')
        for(const m of text.matchAll(soundRegex))
            urls.add(m[1])
    }

    // 6. Referências locais a assets em dist/index.html, dist/texto.html & dist/assets/*.css
    for(const htmlName of [ 'index.html', 'texto.html' ])
    {
        const htmlPath = join(distDir, htmlName)
        if(!existsSync(htmlPath))
            continue
        const distHtml = readFileSync(htmlPath, 'utf8')
        for(const m of distHtml.matchAll(/(?:src|href)=["']([^"']+)["']/g))
        {
            const ref = m[1]
            if(ref.startsWith('http') || ref.startsWith('#') || ref.startsWith('data:') || ref.startsWith('mailto:'))
                continue
            urls.add(ref.replace(/^\.\//, ''))
        }
    }
    for(const cssFile of walk(join(distDir, 'assets')).filter(f => f.endsWith('.css')))
    {
        const css = readFileSync(cssFile, 'utf8')
        for(const m of css.matchAll(/url\(([^)]+)\)/g))
        {
            const ref = m[1].replace(/^['"]|['"]$/g, '')
            if(ref.startsWith('data:') || ref.startsWith('http'))
                continue
            urls.add(ref.replace(/^(\.\.\/)+/, '').replace(/^\.\//, ''))
        }
    }

    return [ ...urls ].sort()
}

function scanLegacyAndOccult()
{
    const forbidden = [
        { name: 'bruno-simon', re: /bruno[- ]simon/gi },
        { name: 'threejs-journey', re: /threejs-journey/gi },
        { name: 'google-analytics', re: /G-JMSN30BQ5J|googletagmanager/gi },
        { name: 'occult', re: /\b(satan|pentagram|demon|devil|lucifer|666)\b/gi },
    ]
    const hits = []
    for(const file of walk(sourcesDir))
    {
        if(!/\.(js|html|styl|css)$/i.test(file))
            continue
        const content = readFileSync(file, 'utf8')
        for(const rule of forbidden)
        {
            const m = content.match(rule.re)
            if(m)
                hits.push(`${rule.name} in ${file}: ${m.join(', ')}`)
        }
    }
    return hits
}

function scanSubpathAndI18n()
{
    const issues = []

    // 1. Root-relative URLs em dist/index.html e dist/texto.html quebram em /timeline/
    for(const htmlName of [ 'index.html', 'texto.html' ])
    {
        const htmlPath = join(distDir, htmlName)
        if(!existsSync(htmlPath))
            continue
        const distHtml = readFileSync(htmlPath, 'utf8')
        for(const m of distHtml.matchAll(/(?:href|src)=["'](\/[^"'/][^"']*)["']/g))
            issues.push(`root-relative URL in dist/${htmlName}: ${m[1]}`)
    }

    // 2. Webmanifest: sem "bruno" nem caminhos root-relative
    const manifestPath = join(distDir, 'favicons', 'site.webmanifest')
    if(existsSync(manifestPath))
    {
        const mf = readFileSync(manifestPath, 'utf8')
        if(/bruno/i.test(mf))
            issues.push('legacy name in dist/favicons/site.webmanifest')
        for(const m of mf.matchAll(/"src"\s*:\s*"(\/[^"]+)"/g))
            issues.push(`root-relative icon in site.webmanifest: ${m[1]}`)
    }

    // 3. Paridade e cobertura de chaves i18n
    const ptKeys = new Set(Object.keys(i18nDict['pt-BR'] || {}))
    const enKeys = new Set(Object.keys(i18nDict.en || {}))
    for(const k of ptKeys)
    {
        if(!enKeys.has(k))
            issues.push(`i18n key missing in en: ${k}`)
    }
    for(const k of enKeys)
    {
        if(!ptKeys.has(k))
            issues.push(`i18n key missing in pt-BR: ${k}`)
    }

    for(const file of walk(sourcesDir))
    {
        if(file.endsWith('.js'))
        {
            const txt = readFileSync(file, 'utf8')
            for(const m of txt.matchAll(/(?:i18n|\bthis\.i18n|\bgame\.i18n)\.t\(\s*['"]([^'"]+)['"]/g))
            {
                if(!ptKeys.has(m[1]) || !enKeys.has(m[1]))
                    issues.push(`missing i18n key "${m[1]}" used in ${file}`)
            }
            for(const m of txt.matchAll(/window\.open\([^)]*['"]_blank['"][^)]*\)/g))
            {
                if(!m[0].includes('noopener'))
                    issues.push(`window.open(_blank) without noopener in ${file}: ${m[0]}`)
            }
            for(const m of txt.matchAll(/new\s+MeshDefaultMaterial\(\s*\{[\s\S]{0,250}?\}\s*\)/g))
            {
                if(/colorNode\s*:\s*[^,\n}]*texture\([^)]*\)(?!\.rgb|\.xyz)/.test(m[0]))
                    issues.push(`MeshDefaultMaterial colorNode texture without .rgb/.xyz in ${file}`)
            }
            if(!file.replaceAll('\\', '/').endsWith('utilities/storage.js'))
            {
                const lines = txt.split('\n')
                lines.forEach((line, idx) =>
                {
                    if(/localStorage\./.test(line) && !/^\s*\/\//.test(line))
                    {
                        const ctx = lines.slice(Math.max(0, idx - 4), Math.min(lines.length, idx + 3)).join(' ')
                        if(!/\btry\s*\{/.test(ctx))
                            issues.push(`unguarded localStorage in ${file}:${idx + 1}`)
                    }
                })
            }
        }
        else if(file.endsWith('.html'))
        {
            const txt = readFileSync(file, 'utf8')
            for(const m of txt.matchAll(/data-i18n(?:-[a-z]+)?=["']([^"']+)["']/g))
            {
                if(!ptKeys.has(m[1]) || !enKeys.has(m[1]))
                    issues.push(`missing i18n key "${m[1]}" in HTML ${file}`)
            }
            if(txt.includes('ui/flags/fr.webp'))
                issues.push(`default flag ui/flags/fr.webp found in ${file}`)
        }
    }

    // 4. Fontes em dist/fonts/: apenas woff2 estaticas (sem eot/ttf/woff/Pally-Variable)
    for(const f of walk(join(distDir, 'fonts')))
    {
        if(!f.endsWith('.woff2') || f.includes('Pally-Variable'))
            issues.push(`unexpected legacy font in dist/fonts: ${f}`)
    }

    return issues
}

async function runPreviewAudit(urls)
{
    const child = spawn(process.execPath, [ './node_modules/vite/bin/vite.js', 'preview', '--port', '4175', '--strictPort' ], {
        cwd: gameDir,
        stdio: [ 'ignore', 'pipe', 'pipe' ]
    })
    let logs = ''
    child.stdout.on('data', d => { logs += d.toString() })
    child.stderr.on('data', d => { logs += d.toString() })

    const killTree = () =>
    {
        try
        {
            if(process.platform === 'win32')
                execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' })
            else
                child.kill('SIGTERM')
        }
        catch {}
    }

    try
    {
        const deadline = Date.now() + 15000
        let homeRes = null
        while(Date.now() < deadline)
        {
            try
            {
                homeRes = await fetch('http://127.0.0.1:4175/')
                if(homeRes.ok) break
            }
            catch {}
            await new Promise(r => setTimeout(r, 200))
        }
        if(!homeRes || !homeRes.ok)
            throw new Error(`vite preview nao respondeu em 15s:\n${logs}`)

        const homeHtml = await homeRes.text()
        const hasPreload = /<link[^>]*rel=["']preload["']/i.test(homeHtml)

        const missing = []
        for(const u of urls)
        {
            const target = `http://127.0.0.1:4175/${u.replace(/^\//, '')}`
            const res = await fetch(target, { method: 'HEAD' })
            if(res.status !== 200)
                missing.push(`${res.status} ${u}`)
        }

        return { homeStatus: homeRes.status, hasPreload, missing }
    }
    finally
    {
        killTree()
    }
}

async function main()
{
    if(!existsSync(distDir))
        throw new Error('dist/ nao existe; rode `npm run build` antes.')

    const env = loadEnv('production', gameDir, '')
    const urls = collectRuntimeAssetUrls(env)
    const preview = await runPreviewAudit(urls)
    const legacyHits = scanLegacyAndOccult()
    const g6PlusIssues = scanSubpathAndI18n()

    const distFiles = walk(distDir)
    let totalBytes = 0
    let musicBytes = 0
    let glbTotal = 0
    let glbCompressed = 0
    let ktxCount = 0
    for(const f of distFiles)
    {
        const sz = statSync(f).size
        totalBytes += sz
        if(f.replaceAll('\\', '/').includes('/sounds/musics/'))
            musicBytes += sz
        if(f.endsWith('.glb')) glbTotal++
        if(f.endsWith('-compressed.glb')) glbCompressed++
        if(f.endsWith('.ktx')) ktxCount++
    }

    console.log(JSON.stringify({
        checkedUrls: urls.length,
        homeStatus: preview.homeStatus,
        hasPreload: preview.hasPreload,
        missingUrls: preview.missing,
        legacyHits,
        g6PlusIssues,
        distTotalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
        distWithoutMusicsMB: Number(((totalBytes - musicBytes) / (1024 * 1024)).toFixed(2)),
        glbTotal,
        glbCompressed,
        ktxCount,
    }, null, 2))

    if(preview.hasPreload || preview.missing.length > 0 || legacyHits.length > 0 || g6PlusIssues.length > 0)
        process.exitCode = 1
}

main().catch((err) =>
{
    console.error(err)
    process.exit(1)
})
