import 'dotenv/config'
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from 'vite'
import wasm from 'vite-plugin-wasm'
import basicSsl from '@vitejs/plugin-basic-ssl'
const gameDir = dirname(fileURLToPath(import.meta.url))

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

const pruneDistPlugin = (compressed, compressedModels) => ({
    name: 'prune-dist-assets',
    apply: 'build',
    closeBundle()
    {
        const distDir = resolve(gameDir, 'dist')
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
        ]
        for(const f of deadFiles)
            removeFile(f)
        const bellDir = join(distDir, 'sounds', 'bell')
        if(existsSync(bellDir) && walkFiles(bellDir).length === 0)
            rmSync(bellDir, { recursive: true, force: true })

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

export default ({ mode }) =>
{
    const env = loadEnv(mode, gameDir, '')
    const compressed = env.VITE_COMPRESSED === '1' || env.VITE_COMPRESSED === 'true'
    const compressedModels = mode === 'production'
        ? (env.VITE_COMPRESSED_MODELS !== '0')
        : (compressed || env.VITE_COMPRESSED_MODELS === '1' || env.VITE_COMPRESSED_MODELS === 'true')

    return {
        root: 'sources/', // Sources files (typically where index.html is)
        envDir: '../',  // Directory where the env file is located
        publicDir: '../static/', // Path from "root" to static assets (files that are served as they are)
        base: './', // Public path (what's after the domain)
        define:
        {
            'import.meta.env.VITE_COMPRESSED_MODELS': JSON.stringify(compressedModels ? '1' : ''),
        },
        server:
        {
            // https: true,
            host: true, // Open to local network and display URL
            open: false
        },
        build:
        {
            outDir: '../dist', // Output in the dist/ folder
            emptyOutDir: true, // Empty the folder first
            sourcemap: false, // Add sourcemap
            rolldownOptions:
            {
                // Duas paginas: o jogo e a versao em texto
                input: [ resolve(gameDir, 'sources/index.html'), resolve(gameDir, 'sources/texto.html') ]
            }
        },
        plugins:
        [
            wasm(),
            reloadOnStaticPlugin(),
            pruneDistPlugin(compressed, compressedModels),
            // basicSsl()
        ]
    }
}
