// Orcamento do dist: tamanho gzip do que baixa antes de jogar e peso total publicado.
// Os tetos tem cerca de 10% de folga sobre o medido em 2026-12; subir um deles e uma decisao.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const distDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'dist')

const walk = (dir) => readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => entry.isDirectory() ? walk(join(dir, entry.name)) : [ join(dir, entry.name) ])

const CHUNKS = [
    // Desde que o ciclo Game.js <-> componentes saiu (3cad6e4), o codigo do jogo entra no chunk de
    // entrada: index.js ja importava Game.js de forma estatica, entao o carregamento nao muda
    { name: 'index + Game (js)', pattern: /^index-.*\.js$/, maxKB: 190 },
    { name: 'PassionParkArea (js)', pattern: /^PassionParkArea-.*\.js$/, maxKB: 25 },
    { name: 'UnderwaterWorld (js)', pattern: /^UnderwaterWorld-.*\.js$/, maxKB: 18 },
    { name: 'lang (js)', pattern: /^lang-.*\.js$/, maxKB: 18 },
    { name: 'i18n (js)', pattern: /^i18n-.*\.js$/, maxKB: 19 },
    { name: 'index (css)', pattern: /^index-.*\.css$/, maxKB: 22 },
    { name: 'three.webgpu', pattern: /^three\.webgpu-.*\.js$/, maxKB: 220 },
    { name: 'three.core', pattern: /^three\.core-.*\.js$/, maxKB: 112 },
    { name: 'rapier (wasm)', pattern: /^rapier_wasm.*\.wasm$/, maxKB: 1265 },
    { name: 'texto (js)', pattern: /^texto-.*\.js$/, maxKB: 3 },
    { name: 'texto (css)', pattern: /^texto-.*\.css$/, maxKB: 12 },
]

const files = walk(distDir)
const rows = []
let failed = false

const check = (name, value, max, unit) =>
{
    const ok = value <= max
    failed ||= !ok
    rows.push(`${ok ? 'ok  ' : 'FALHA'} ${name.padEnd(24)} ${value.toFixed(1).padStart(8)} ${unit} (teto ${max})`)
}

for(const chunk of CHUNKS)
{
    const matches = files.filter((file) => chunk.pattern.test(file.split(/[\\/]/).pop()))
    if(matches.length !== 1)
    {
        failed = true
        rows.push(`FALHA ${chunk.name}: esperava 1 arquivo, achei ${matches.length}`)
        continue
    }
    check(chunk.name, gzipSync(readFileSync(matches[0])).length / 1024, chunk.maxKB, 'kB gzip')
}

let total = 0
let music = 0
for(const file of files)
{
    const size = statSync(file).size
    total += size
    if(/[\\/]musics[\\/]/.test(file))
        music += size
}
check('dist sem musicas', (total - music) / 1048576, 13.4, 'MB')
check('dist total', total / 1048576, 24, 'MB')

// Preload combinado de fontes WOFF2 em dist/texto.html <= 60 KB
const textoHtml = readFileSync(join(distDir, 'texto.html'), 'utf8')
const preloadHrefs = [ ...textoHtml.matchAll(/<link[^>]*rel=["']preload["'][^>]*as=["']font["'][^>]*href=["']([^"']+)["']/gi) ].map((m) => m[1])
if(preloadHrefs.length === 0)
{
    failed = true
    rows.push('FALHA texto fonts preload: nenhum <link rel="preload" as="font"> encontrado')
}
else
{
    let preloadBytes = 0
    for(const href of preloadHrefs)
    {
        const target = resolve(distDir, href.replace(/^\.\//, ''))
        preloadBytes += statSync(target).size
    }
    check('texto fonts preload', preloadBytes / 1024, 60, 'KB')
}

console.log(rows.join('\n'))
process.exit(failed ? 1 : 0)
