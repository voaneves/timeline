import 'dotenv/config'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'
import wasm from 'vite-plugin-wasm'
import { renderTextoBody } from './sources/textoRender.js'
const gameDir = dirname(fileURLToPath(import.meta.url))
// Pasta de saida do build atual (configResolved); padrao dist/
let buildOutDir = resolve(gameDir, 'dist')

function walkFiles(dir, out = [])
{
    if(!existsSync(dir))
        return out
    for(const entry of readdirSync(dir, { withFileTypes: true }))
    {
        const full = join(dir, entry.name)
        if(entry.isDirectory())
            walkFiles(full, out)
        else
            out.push(full)
    }
    return out
}

const sha1 = (filePath) => createHash('sha1').update(readFileSync(filePath)).digest('hex')

// Transcoder Basis das texturas KTX2, servido em basis/ a partir do three instalado (versões sempre casadas).
// O KTX2Loader cria o worker a partir de um blob:, que herda a CSP da página; o transcoder (embind)
// usa new Function e a CSP sem 'unsafe-eval' o bloqueia: toda textura .ktx ficava pendurada.
// Um worker carregado por URL do mesmo domínio segue a CSP da própria resposta (o GitHub Pages não
// manda nenhuma), então o corpo vai num arquivo, montado como em KTX2Loader.init() (three r187).
// ResourcesLoader.initKtx2 troca o criador de workers do loader para usar este arquivo.
const basisLibDir = join(gameDir, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'basis')
const ktx2WorkerFile = 'ktx2-worker.js'
const basisWasmFile = 'basis_transcoder.wasm'
const buildKtx2WorkerSource = async () =>
{
    const { KTX2Loader } = await import('three/examples/jsm/loaders/KTX2Loader.js')
    const fn = KTX2Loader.BasisWorker.toString()
    return [
        '/* constants */',
        'let _EngineFormat = ' + JSON.stringify(KTX2Loader.EngineFormat),
        'let _EngineType = ' + JSON.stringify(KTX2Loader.EngineType),
        'let _TranscoderFormat = ' + JSON.stringify(KTX2Loader.TranscoderFormat),
        'let _BasisFormat = ' + JSON.stringify(KTX2Loader.BasisFormat),
        '/* basis_transcoder.js */',
        readFileSync(join(basisLibDir, 'basis_transcoder.js'), 'utf8'),
        '/* worker */',
        fn.substring(fn.indexOf('{') + 1, fn.lastIndexOf('}')),
    ].join('\n')
}
const ktx2TranscoderPlugin = (compressed) => ({
    name: 'ktx2-transcoder',
    configureServer(server)
    {
        if(!compressed)
            return
        let workerSource = null
        server.middlewares.use(async (req, res, next) =>
        {
            const path = (req.url || '').split('?')[0]
            if(path.endsWith(`/basis/${ktx2WorkerFile}`))
            {
                workerSource ??= await buildKtx2WorkerSource()
                res.setHeader('Content-Type', 'text/javascript')
                res.end(workerSource)
            }
            else if(path.endsWith(`/basis/${basisWasmFile}`))
            {
                res.setHeader('Content-Type', 'application/wasm')
                res.end(readFileSync(join(basisLibDir, basisWasmFile)))
            }
            else
                next()
        })
    },
    async generateBundle()
    {
        if(!compressed)
            return
        this.emitFile({ type: 'asset', fileName: `basis/${ktx2WorkerFile}`, source: await buildKtx2WorkerSource() })
        this.emitFile({ type: 'asset', fileName: `basis/${basisWasmFile}`, source: readFileSync(join(basisLibDir, basisWasmFile)) })
    },
})

const pruneDistPlugin = (compressed, compressedModels, standalone) => ({
    name: 'prune-dist-assets',
    apply: 'build',
    // Usa o outDir resolvido: um build com --outDir nao pode podar o dist/ de outro build
    configResolved(config)
    {
        buildOutDir = resolve(config.root, config.build.outDir)
    },
    closeBundle()
    {
        const distDir = buildOutDir
        if(!existsSync(distDir))
            return

        let removedCount = 0
        let removedBytes = 0
        const removeFile = (filePath) =>
        {
            if(!existsSync(filePath))
                return
            removedBytes += statSync(filePath).size
            rmSync(filePath, { force: true })
            removedCount++
        }

        const files = walkFiles(distDir)

        // 1. Encoders e copia static/draco redundantes (Three.js r187 empacota os decoders em assets/)
        const dracoDir = join(distDir, 'draco')
        if(existsSync(dracoDir))
        {
            for(const f of walkFiles(dracoDir))
                removeFile(f)
            rmSync(dracoDir, { recursive: true, force: true })
        }

        // 2. Quando modelos comprimidos estao ativos, remover .glb bruto que ja tem irmao -compressed.glb
        if(compressedModels)
        {
            for(const f of files)
            {
                if(f.endsWith('.glb') && !f.endsWith('-compressed.glb'))
                {
                    const compressedSibling = f.replace(/\.glb$/, '-compressed.glb')
                    if(existsSync(compressedSibling))
                        removeFile(f)
                }
            }
        }

        // 3. Quando texturas KTX2 nao estao ativas, remover *.ktx e basis/
        if(!compressed)
        {
            for(const f of files)
            {
                if(f.endsWith('.ktx'))
                    removeFile(f)
            }
            const basisDir = join(distDir, 'basis')
            if(existsSync(basisDir))
            {
                for(const f of walkFiles(basisDir))
                    removeFile(f)
                rmSync(basisDir, { recursive: true, force: true })
            }
        }

        // 3a. Com KTX2 ativo o jogo pede .ktx no lugar de .png (Game.js, Intro.js, ProjectsArea.js):
        //     o .png com irmao .ktx fora de ui/ nao e pedido
        if(compressed)
        {
            for(const f of files)
            {
                if(f.endsWith('.png') && !/[\\/]ui[\\/]/.test(f.slice(distDir.length)) && existsSync(f.replace(/\.png$/, '.ktx')))
                    removeFile(f)
            }

            // O transcoder vem de basis/ (ktx2TranscoderPlugin): a cópia que o bundler pôs em
            // assets/ (new URL do KTX2Loader) nunca é pedida
            for(const f of walkFiles(join(distDir, 'assets')))
            {
                if(/[\\/]basis_transcoder-[^\\/]+\.(js|wasm)$/.test(f))
                    removeFile(f)
            }
        }

        // 3b. Sem KTX2 o KTX2Loader (import dinamico em ResourcesLoader.initKtx2) e o transcoder
        //     empacotado em assets/ nunca sao pedidos
        if(!compressed)
        {
            for(const f of walkFiles(join(distDir, 'assets')))
            {
                if(/[\\/](KTX2Loader|basis_transcoder)-[^\\/]+\.(js|wasm)$/.test(f))
                    removeFile(f)
            }
        }

        // 3c. Draco: o DRACOLoader usa so draco_wasm_wrapper.js + draco_decoder.wasm (conjunto padrao).
        //     O three tambem referencia por new URL() o conjunto libs/draco/gltf (DRACO_GLTF_CONFIG, nao usado
        //     aqui) e o draco_decoder.js (fallback sem WebAssembly); o Vite empacota os dois sem uso.
        const dracoLibDir = resolve(gameDir, 'node_modules/three/examples/jsm/libs/draco')
        const unusedDraco = new Set()
        for(const f of [ ...walkFiles(join(dracoLibDir, 'gltf')), join(dracoLibDir, 'draco_decoder.js') ])
        {
            if(existsSync(f))
                unusedDraco.add(sha1(f))
        }
        for(const f of walkFiles(join(distDir, 'assets')))
        {
            if(/[\\/]draco_[^\\/]+\.(js|wasm)$/.test(f) && unusedDraco.has(sha1(f)))
                removeFile(f)
        }

        // 3d. Sem servidor (standalone) o mural Whispers nao existe e as bandeiras do seletor
        //     (InputFlag) nao sao pedidas; ui/flags/br.webp fica porque o index.html a usa
        if(standalone)
        {
            for(const f of walkFiles(join(distDir, 'ui', 'flags')))
            {
                if(!f.endsWith('br.webp'))
                    removeFile(f)
            }
        }

        // 4. Remover PNGs de UI quando ha irmao .webp
        const uiDir = join(distDir, 'ui')
        for(const f of walkFiles(uiDir))
        {
            if(f.endsWith('.png') && existsSync(f.replace(/\.png$/, '.webp')))
                removeFile(f)
        }

        // 5. Remover pastas sazonais sem referencia no codigo
        for(const dirName of [ 'christmas', 'blackFriday', 'easter' ])
        {
            const deadDir = join(distDir, dirName)
            if(existsSync(deadDir))
            {
                for(const f of walkFiles(deadDir))
                    removeFile(f)
                rmSync(deadDir, { recursive: true, force: true })
            }
        }
        removeFile(join(distDir, 'ui', 'previews', 'easter.png'))
        removeFile(join(distDir, 'ui', 'previews', 'easter.webp'))

        // 6. Manter apenas fontes woff2 usadas (Pally-Regular/Medium/Bold.woff2)
        const fontsDir = join(distDir, 'fonts')
        for(const f of walkFiles(fontsDir))
        {
            if(!f.endsWith('.woff2') || f.includes('Pally-Variable'))
                removeFile(f)
        }

        // 7. Remover arquivos individuais sem referencia em sources/
        const deadFiles = [
            join(distDir, 'sounds', 'bell', 'Epic Bell Impact Hit.mp3'),
            join(distDir, 'vehicle', 'defaultAntenna-compressed.glb'),
            join(distDir, 'vehicle', 'defaultAntenna.glb'),
            join(distDir, 'overlay', 'overlayPatternOriginal.png'),
            join(distDir, 'ui', 'discord.svg'),
            join(distDir, 'ui', 'egg.svg'),
            join(distDir, 'interactivePoints', 'interactivePointsKeyIconB.png'),
            join(distDir, 'interactivePoints', 'interactivePointsKeyIconCircle.png'),
            join(distDir, 'overlay', 'overlayPatternOriginal.ktx'),
            join(distDir, 'interactivePoints', 'interactivePointsKeyIconB.ktx'),
            join(distDir, 'interactivePoints', 'interactivePointsKeyIconCircle.ktx'),
            join(distDir, 'jukebox', 'jukeboxMusicNotes.ktx'),
            join(distDir, 'jukebox', 'jukeboxMusicNotes.png'),
        ]
        for(const f of deadFiles)
            removeFile(f)
        const bellDir = join(distDir, 'sounds', 'bell')
        if(existsSync(bellDir) && walkFiles(bellDir).length === 0)
            rmSync(bellDir, { recursive: true, force: true })
        const jukeboxDir = join(distDir, 'jukebox')
        if(existsSync(jukeboxDir) && walkFiles(jukeboxDir).length === 0)
            rmSync(jukeboxDir, { recursive: true, force: true })

        const savedMb = (removedBytes / (1024 * 1024)).toFixed(2)
        console.log(`[prune-dist] Removidos ${removedCount} arquivos redundantes (-${savedMb} MB) em dist/`)
    }
})

// Mudanca em static/ recarrega a pagina inteira. Reiniciar o servidor reotimizava as
// dependencias e deixava a aba aberta com duas copias do Rapier (respawn em loop).
const reloadOnStaticPlugin = () => ({
    name: 'reload-on-static',
    apply: 'serve',
    configureServer(server)
    {
        const staticDir = resolve(gameDir, 'static')
        let timeout = null
        const onChange = (file) =>
        {
            // relative() ignora a caixa da letra do drive no Windows, startsWith nao
            const path = relative(staticDir, resolve(file))
            if(path.startsWith('..') || isAbsolute(path))
                return
            clearTimeout(timeout)
            timeout = setTimeout(() => server.ws.send({ type: 'full-reload', path: '*' }), 400)
        }
        server.watcher.add(staticDir)
        server.watcher.on('add', onChange).on('change', onChange).on('unlink', onChange)
    }
})

// Pré-renderiza dist/texto.html em build (e serve) com conteúdo completo pt-BR e preload de fontes (<= 60 KB)
const prerenderTextoPlugin = () => ({
    name: 'prerender-texto-html',
    transformIndexHtml(html, ctx)
    {
        if(!html.includes('<!--PRERENDER_TEXTO_BODY-->'))
            return html

        const preloads = ctx?.server ? '' : '<!--PRERENDER_TEXTO_PRELOADS-->'
        return html
            .replace('<!--PRERENDER_TEXTO_PRELOADS-->', preloads)
            .replace('<!--PRERENDER_TEXTO_BODY-->', renderTextoBody('pt-BR'))
    },
    configResolved(config)
    {
        buildOutDir = resolve(config.root, config.build.outDir)
    },
    closeBundle()
    {
        const distDir = buildOutDir
        const htmlPath = join(distDir, 'texto.html')
        const assetsDir = join(distDir, 'assets')
        // Le direto em vez de checar antes: sem janela entre a checagem e o uso
        let assetFiles, source
        try
        {
            assetFiles = readdirSync(assetsDir)
            source = readFileSync(htmlPath, 'utf8')
        }
        catch(error)
        {
            if(error.code === 'ENOENT')
                return
            throw error
        }

        const targets = [ /^schibsted-grotesk-(?!italic-).*\.woff2$/, /^fraunces-italic-display-.*\.woff2$/ ]
        const preloads = []
        for(const rx of targets)
        {
            const hit = assetFiles.find((file) => rx.test(file))
            if(hit)
                preloads.push(`<link rel="preload" as="font" type="font/woff2" href="./assets/${hit}" crossorigin>`)
        }
        const html = source
            .replace('<!--PRERENDER_TEXTO_PRELOADS-->', preloads.join('\n    '))
            .replace('<!--PRERENDER_TEXTO_BODY-->', renderTextoBody('pt-BR'))
        writeFileSync(htmlPath, html, 'utf8')
    },
})

export default ({ mode }) =>
{
    const env = loadEnv(mode, gameDir, '')
    // Em produção as texturas KTX2 e os modelos comprimidos são o padrão ('0' ou 'false' desligam);
    // o .env é ignorado pelo git, então o CI depende deste padrão
    const compressed = mode === 'production'
        ? (env.VITE_COMPRESSED !== '0' && env.VITE_COMPRESSED !== 'false')
        : (env.VITE_COMPRESSED === '1' || env.VITE_COMPRESSED === 'true')
    const standalone = !env.VITE_SERVER_URL
    const compressedModels = mode === 'production'
        ? (env.VITE_COMPRESSED_MODELS !== '0')
        : (compressed || env.VITE_COMPRESSED_MODELS === '1' || env.VITE_COMPRESSED_MODELS === 'true')

    return {
        root: 'sources/', // Fontes (onde fica o index.html)
        envDir: '../',  // Pasta do arquivo .env
        publicDir: '../static/', // Path from "root" to static assets (files that are served as they are)
        base: './', // Caminho público (o que vem depois do domínio)
        define:
        {
            // Normalizados para '1' ou '': o código testa com `!!` ou `=== '1'`, e 'false'/'0' no .env não ligam nada
            'import.meta.env.VITE_COMPRESSED': JSON.stringify(compressed ? '1' : ''),
            'import.meta.env.VITE_COMPRESSED_MODELS': JSON.stringify(compressedModels ? '1' : ''),
        },
        server:
        {
            // https: true,
            host: true, // Abre para a rede local e mostra a URL
            open: false
        },
        build:
        {
            outDir: '../dist', // Saída na pasta dist/
            emptyOutDir: true, // Esvazia a pasta antes
            sourcemap: false, // Gera sourcemap
            rolldownOptions:
            {
                // Duas paginas: o jogo e a versao em texto
                input: [ resolve(gameDir, 'sources/index.html'), resolve(gameDir, 'sources/texto.html') ],
                output:
                {
                    // three.core e three.webgpu em chunks proprios: cache separado do codigo do jogo
                    codeSplitting:
                    {
                        groups:
                        [
                            { name: (id) => /[\\/]node_modules[\\/]three[\\/]build[\\/]three\.core\.js$/.test(id) ? 'three.core' : null },
                            { name: (id) => /[\\/]node_modules[\\/]three[\\/]build[\\/]three\.webgpu\.js$/.test(id) ? 'three.webgpu' : null },
                        ]
                    }
                }
            }
        },
        plugins:
        [
            wasm(),
            prerenderTextoPlugin(),
            reloadOnStaticPlugin(),
            ktx2TranscoderPlugin(compressed),
            pruneDistPlugin(compressed, compressedModels, standalone),
        ]
    }
}
