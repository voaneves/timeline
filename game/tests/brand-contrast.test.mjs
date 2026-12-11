import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderTextoBody } from '../sources/textoRender.js'
import { storageGet, storageSet } from '../sources/Game/utilities/storage.js'
import projects from '../sources/data/projects.js'

const gameDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const tokensPath = join(gameDir, 'node_modules', '@voaneves', 'brand', 'dist', 'tokens.json')
const textoCssPath = join(gameDir, 'sources', 'texto.css')

const parseHex = (hex) =>
{
    const clean = hex.replace('#', '')
    return [
        parseInt(clean.slice(0, 2), 16),
        parseInt(clean.slice(2, 4), 16),
        parseInt(clean.slice(4, 6), 16),
    ]
}

const luminance = ([ r, g, b ]) =>
{
    const toLin = (v) =>
    {
        const s = v / 255
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b)
}

const contrastRatio = (hex1, hex2) =>
{
    const l1 = luminance(parseHex(hex1))
    const l2 = luminance(parseHex(hex2))
    const lighter = Math.max(l1, l2)
    const darker = Math.min(l1, l2)
    return (lighter + 0.05) / (darker + 0.05)
}

const resolveTokenHex = (tokens, pathStr, mode) =>
{
    let cur = tokens
    for(const part of pathStr.split('.'))
        cur = cur?.[part]
    assert.ok(cur, `Token nao encontrado: ${pathStr}`)
    let val = mode === 'dark' ? (cur.$dark ?? cur.$value) : cur.$value
    const seen = new Set()
    while(typeof val === 'string' && /^\{.+\}$/.test(val))
    {
        const refPath = val.slice(1, -1)
        assert.ok(!seen.has(refPath), `Ciclo de tokens: ${refPath}`)
        seen.add(refPath)
        let refCur = tokens
        for(const p of refPath.split('.'))
            refCur = refCur?.[p]
        val = mode === 'dark' ? (refCur?.$dark ?? refCur?.$value) : refCur?.$value
    }
    return val
}

test('dtcg-contrast (@voaneves/brand): pares semanticos atingem WCAG AA e proibem branco/creme sobre Sinal', () =>
{
    const tokens = JSON.parse(readFileSync(tokensPath, 'utf8'))
    const pairs = [
        [ 'color.text', 'color.surface', 4.5 ],
        [ 'color.text-muted', 'color.surface', 4.5 ],
        [ 'color.text', 'color.surface-soft', 4.5 ],
        [ 'color.text', 'color.surface-raised', 4.5 ],
        [ 'color.signal-ink', 'color.surface', 4.5 ],
        [ 'color.signal-ink', 'color.surface-soft', 4.5 ],
        [ 'color.text-on-signal', 'color.surface-signal', 4.5 ],
        [ 'color.text-on-inverse', 'color.surface-inverse', 4.5 ],
        [ 'color.text-muted-on-inverse', 'color.surface-inverse', 4.5 ],
        [ 'color.line-strong', 'color.surface', 3.0 ],
    ]

    for(const mode of [ 'light', 'dark' ])
    {
        for(const [ fgPath, bgPath, minRatio ] of pairs)
        {
            const fg = resolveTokenHex(tokens, fgPath, mode)
            const bg = resolveTokenHex(tokens, bgPath, mode)
            const ratio = contrastRatio(fg, bg)
            assert.ok(ratio >= minRatio, `[${mode}] ${fgPath} (${fg}) sobre ${bgPath} (${bg}) deu ${ratio.toFixed(2)} < ${minRatio}`)
        }
    }

    const whiteHex = resolveTokenHex(tokens, 'ref.color.white', 'light')
    const creamHex = resolveTokenHex(tokens, 'ref.color.cream.100', 'light')
    const signalLight = resolveTokenHex(tokens, 'color.surface-signal', 'light')
    assert.ok(contrastRatio(whiteHex, signalLight) < 4.5)
    assert.ok(contrastRatio(creamHex, signalLight) < 4.5)
})

test('texto.css nao possui cores hexadecimais hardcoded', () =>
{
    const css = readFileSync(textoCssPath, 'utf8')
    const stripped = css.replace(/url\(["']data:[^)]+\)/g, '')
    const hexHits = stripped.match(/#[0-9a-fA-F]{3,8}\b/g) || []
    assert.deepEqual(hexHits, [], `Cores hex hardcoded encontradas em texto.css: ${hexHits.join(', ')}`)
})

test('renderTextoBody: ordem reversa, zero cabecalhos em <summary> e projetos completos em PT-BR e EN', () =>
{
    for(const lang of [ 'pt-BR', 'en' ])
    {
        const html = renderTextoBody(lang)
        const carreiraSec = html.slice(html.indexOf('id="trajetoria"'), html.indexOf('id="ano-a-ano"'))
        const anosSec = html.slice(html.indexOf('id="ano-a-ano"'), html.indexOf('id="projetos"'))
        assert.ok(carreiraSec.indexOf('Transforma') < carreiraSec.indexOf('Origens') || carreiraSec.indexOf('Digital Transformation') < carreiraSec.indexOf('Origins'), `${lang}: trajetoria deve ser reversa`)
        assert.ok(anosSec.indexOf('2026') >= 0 && anosSec.indexOf('1994') >= 0, `${lang}: anos 2026 e 1994 presentes`)
        assert.ok(anosSec.indexOf('2026') < anosSec.indexOf('1994'), `${lang}: ano a ano deve ser reverso (2026 antes de 1994)`)
        assert.ok(!html.includes('GitHub · GitHub'), `${lang}: duplicacao GitHub presente`)
        for(const m of html.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/gi))
            assert.ok(!/<h[1-6]\b/i.test(m[1]), `${lang}: heading proibido dentro de <summary>`)

        assert.ok(!/datetime=["']\d{4}\/\d{4}["']/.test(html), `${lang}: datetime nao deve usar intervalo invalido YYYY/YYYY`)

        for(const project of projects)
        {
            const summary = typeof project.summary === 'string' ? project.summary : project.summary[lang]
            assert.ok(summary && summary.length > 12, `${lang}: summary ausente para ${project.title}`)
            assert.ok(html.includes(project.title), `${lang}: projeto ${project.title} ausente`)
        }
    }
})

test('storageGet nao retorna cache em memoria obsoleto quando localStorage real retorna null', () =>
{
    const prevWindow = globalThis.window
    const backing = new Map()
    globalThis.window = {
        localStorage: {
            getItem: (k) => (backing.has(k) ? backing.get(k) : null),
            setItem: (k, v) => backing.set(k, String(v)),
            removeItem: (k) => backing.delete(k),
        },
    }
    try
    {
        storageSet('cross_tab_test', 'dark')
        assert.equal(storageGet('cross_tab_test', 'fallback'), 'dark')
        backing.delete('cross_tab_test')
        assert.equal(storageGet('cross_tab_test', 'fallback'), 'fallback')
    }
    finally
    {
        if(prevWindow === undefined)
            delete globalThis.window
        else
            globalThis.window = prevWindow
    }
})
