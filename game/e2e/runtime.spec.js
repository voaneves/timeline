// Cenarios de runtime (plano v2, secao 8.2): viewports extremos, resize, aba oculta, perda de contexto e #debug
import { expect, test } from '@playwright/test'
import { monitor } from './lib/monitor.js'

const boot = async (page, { tap = false, hash = '' } = {}) =>
{
    await page.addInitScript(() => localStorage.setItem('ignition', '1'))
    await page.goto(`./${hash}`)
    const start = page.locator('.js-loading-start')
    await expect(start).toBeVisible()
    await (tap ? start.tap() : start.click())
    await expect(page.locator('html')).toHaveClass(/is-started/)
    await expect(page.locator('.js-loading')).toHaveCount(0)
}

// Prova que fisica, entradas e loop de render estao vivos: segurar W (ou S, se estiver contra uma
// barreira) tem de subir o velocimetro em 3+ km/h. Um valor congelado (loop parado) nao passa, e a
// desaceleracao natural nao sobe a velocidade, entao so a tecla faz passar. Espera o carro quase
// parar, mas sem exigir: em runner lento ele pode seguir rolando (W acelera se rola para frente,
// S se rola de re), e o caso fica anotado no relatorio.
// O Ticker limita cada quadro a 1/30 s de jogo: em viewport enorme no SwiftShader (poucos fps)
// o tempo de jogo anda devagar, entao `hold` (ms reais por tecla) precisa crescer.
const drive = async (page, { hold = 8_000, timeout = 60_000 } = {}) =>
{
    const speed = page.locator('.js-speedo-val')
    const read = async () => Number(await speed.textContent()) || 0
    await expect.poll(read, { timeout: 20_000 }).toBeLessThanOrEqual(5).catch(async () =>
        test.info().annotations.push({ type: 'drive', description: `carro nao parou: ${await read()} km/h` }))
    await expect(async () =>
    {
        const baseline = await read()
        let moved = false
        for(const key of [ 'KeyW', 'KeyS' ])
        {
            await page.keyboard.down(key)
            try { await expect.poll(read, { timeout: hold }).toBeGreaterThanOrEqual(baseline + 3); moved = true }
            catch { /* tenta a outra direcao */ }
            finally { await page.keyboard.up(key) }
            if(moved) break
        }
        expect(moved).toBe(true)
    }).toPass({ timeout })
}

const canvasBox = (page) => page.evaluate(() =>
{
    const rect = document.querySelector('.js-canvas').getBoundingClientRect()
    return { width: rect.width, height: rect.height, innerWidth: window.innerWidth, innerHeight: window.innerHeight }
})

const newContext = (browser, options) => browser.newContext({ locale: 'pt-BR', ...options })

test('landscape mobile 844x390: carrega e o HUD nao se sobrepoe nem sai da viewport', async ({ browser }) =>
{
    const context = await newContext(browser, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })
    const page = await context.newPage()
    const problems = monitor(page)
    try
    {
        await boot(page, { tap: true })
        await expect(page.locator('.js-zone-hud')).toBeVisible()
        // O HUD entra animado: mede de novo ate as caixas assentarem (runner lento demora mais)
        await expect(async () =>
        {
            const boxes = await page.evaluate(() =>
            {
                const selectors = [ '.js-menu-trigger', '.js-map-trigger', '.js-audio-trigger', '.js-zone-hud', '.js-aaa-speedo', '.js-aaa-compass' ]
                const out = []
                for(const selector of selectors)
                {
                    const el = document.querySelector(selector)
                    if(!el) continue
                    const style = getComputedStyle(el)
                    const r = el.getBoundingClientRect()
                    if(style.display === 'none' || style.visibility === 'hidden' || r.width === 0 || r.height === 0) continue
                    out.push({ selector, x: r.x, y: r.y, right: r.right, bottom: r.bottom })
                }
                return { out, w: window.innerWidth, h: window.innerHeight, overflow: document.documentElement.scrollWidth - window.innerWidth }
            })
            expect(boxes.out.length).toBeGreaterThanOrEqual(3)
            expect(boxes.overflow).toBeLessThanOrEqual(1)
            for(const b of boxes.out)
            {
                expect(b.x, `${b.selector} x`).toBeGreaterThanOrEqual(-1)
                expect(b.y, `${b.selector} y`).toBeGreaterThanOrEqual(-1)
                expect(b.right, `${b.selector} right`).toBeLessThanOrEqual(boxes.w + 1)
                expect(b.bottom, `${b.selector} bottom`).toBeLessThanOrEqual(boxes.h + 1)
            }
            // Sobreposicao "grave": mais de 25% da menor caixa coberta por outra
            for(let i = 0; i < boxes.out.length; i++)
                for(let j = i + 1; j < boxes.out.length; j++)
                {
                    const a = boxes.out[i], b = boxes.out[j]
                    const ow = Math.min(a.right, b.right) - Math.max(a.x, b.x)
                    const oh = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y)
                    if(ow <= 0 || oh <= 0) continue
                    const small = Math.min((a.right - a.x) * (a.bottom - a.y), (b.right - b.x) * (b.bottom - b.y))
                    expect(ow * oh / small, `${a.selector} x ${b.selector}`).toBeLessThan(0.25)
                }
        }).toPass({ timeout: 30_000 })
        expect(problems).toEqual([])
    }
    finally { await context.close() }
})

test('ultrawide 2560x1080: carrega e o canvas ocupa a viewport', async ({ browser }) =>
{
    const context = await newContext(browser, { viewport: { width: 2560, height: 1080 } })
    const page = await context.newPage()
    const problems = monitor(page)
    try
    {
        await boot(page)
        await drive(page, { hold: 30_000, timeout: 120_000 })
        const box = await canvasBox(page)
        expect(Math.abs(box.width - 2560)).toBeLessThanOrEqual(2)
        expect(Math.abs(box.height - 1080)).toBeLessThanOrEqual(2)
        expect(problems).toEqual([])
    }
    finally { await context.close() }
})

test('resize dinamico durante a conducao: o canvas acompanha e nao ha erros', async ({ page }) =>
{
    const problems = monitor(page)
    await boot(page)
    await drive(page)

    await page.keyboard.down('KeyW')
    try
    {
        for(const [ width, height ] of [ [ 1280, 720 ], [ 800, 600 ], [ 1440, 900 ] ])
        {
            await page.setViewportSize({ width, height })
            await expect(async () =>
            {
                const box = await canvasBox(page)
                expect(Math.abs(box.width - width)).toBeLessThanOrEqual(2)
                expect(Math.abs(box.height - height)).toBeLessThanOrEqual(2)
            }).toPass({ timeout: 30_000 })
            await page.waitForTimeout(1500)
        }
    }
    finally { await page.keyboard.up('KeyW') }

    await drive(page)
    expect(problems).toEqual([])
})

test('aba oculta e congelada por 30+ s: ao voltar, sem erro e responde ao input', async ({ page }) =>
{
    const problems = monitor(page)
    await boot(page)
    await drive(page)

    // Como numa troca de aba: o foco sai (o teclado solta as teclas), document.hidden fica
    // verdadeiro (Player, Quality e Title consultam) e o Chromium congela timers e rAF.
    // Ao voltar, o ticker recebe um delta de 30+ s de uma vez.
    await page.evaluate(() =>
    {
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
        document.dispatchEvent(new Event('visibilitychange'))
        window.dispatchEvent(new Event('blur'))
        window.dispatchEvent(new Event('pagehide'))
    })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Page.setWebLifecycleState', { state: 'frozen' })
    await page.waitForTimeout(32_000)
    await cdp.send('Page.setWebLifecycleState', { state: 'active' })
    await page.evaluate(() =>
    {
        delete document.visibilityState
        delete document.hidden
        document.dispatchEvent(new Event('visibilitychange'))
        window.dispatchEvent(new Event('focus'))
        window.dispatchEvent(new Event('pageshow'))
    })
    await page.waitForTimeout(1500)

    await drive(page)
    const map = page.locator('.js-modal[data-name="map"]')
    await page.keyboard.press('KeyM')
    await expect(map).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(map).toBeHidden()
    expect(problems).toEqual([])
})

test('perda de contexto WebGL: mostra o card de recuperacao e ele continua apos restaurar', async ({ page }) =>
{
    const problems = monitor(page)
    await boot(page)
    await drive(page)

    // So roda no backend WebGL2 (sem GPU, o runner cai no SwiftShader); no WebGPU nao ha WEBGL_lose_context
    const supported = await page.evaluate(() => !!document.querySelector('.js-canvas').getContext('webgl2')?.getExtension('WEBGL_lose_context'))
    test.skip(!supported, 'backend WebGPU: sem WEBGL_lose_context neste runner')

    const fallback = page.locator('.js-context-lost-fallback')
    await page.evaluate(() => { window.__loseContext = document.querySelector('.js-canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); window.__loseContext.loseContext() })
    await expect(fallback).toBeVisible({ timeout: 10_000 })

    // O WebGLBackend do three nao reconstroi os recursos: o card continua para recarregar ou ir ao texto
    await page.evaluate(() => window.__loseContext.restoreContext())
    await page.waitForTimeout(3000)
    await expect(fallback).toBeVisible()
    await expect(fallback).toHaveCount(1)

    // O unico erro esperado e o log do proprio tratamento da perda
    expect(problems.filter((p) => !p.includes('GPU device/context lost'))).toEqual([])
    expect(problems.some((p) => p.includes('GPU device/context lost'))).toBe(true)
})

test('painel #debug abre sem erro de console', async ({ page }) =>
{
    const problems = monitor(page)
    await boot(page, { hash: '#debug' })
    const panel = page.locator('.tp-dfwv').first()
    await expect(panel).toBeVisible()
    await drive(page)
    // H alterna o painel (Debug.js)
    await page.keyboard.press('KeyH')
    await expect(panel).toBeHidden()
    await page.keyboard.press('KeyH')
    await expect(panel).toBeVisible()
    expect(problems).toEqual([])
})
