// Serve game/dist em /timeline/, como o GitHub Pages: pega caminho absoluto que so funciona na raiz.
// Uso: node scripts/ci/serve-dist.mjs [porta]
import { createReadStream, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = '/timeline/'
const distDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist')
const port = Number(process.argv[2] ?? 4173)

const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.wasm': 'application/wasm',
    '.glb': 'model/gltf-binary',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.mp3': 'audio/mpeg',
    '.woff2': 'font/woff2',
}

const fileFor = (pathname) =>
{
    if(!pathname.startsWith(BASE))
        return null

    let file = join(distDir, decodeURIComponent(pathname.slice(BASE.length)))
    if(file !== distDir && !file.startsWith(distDir + sep))
        return null

    try
    {
        if(statSync(file).isDirectory())
            file = join(file, 'index.html')
        return statSync(file).isFile() ? file : null
    }
    catch
    {
        return null
    }
}

createServer((request, response) =>
{
    let file = null
    try { file = fileFor(new URL(request.url, 'http://localhost').pathname) }
    catch { /* URL malformada vira 404 */ }

    if(!file)
    {
        response.writeHead(404, { 'content-type': 'text/plain' })
        response.end('404')
        return
    }

    response.writeHead(200, { 'content-type': types[extname(file).toLowerCase()] ?? 'application/octet-stream' })
    createReadStream(file).pipe(response)
}).listen(port, '127.0.0.1', () => console.log(`dist em http://127.0.0.1:${port}${BASE}`))
