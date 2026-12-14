// Versao em texto: temas reais, troca de idioma, entrega sem JS, viewports, zoom 200%, reduced-motion e WCAG 2.2 AA
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { monitor } from './lib/monitor.js'

const serious = async (page) =>
{
    const { violations } = await new AxeBuilder({ page }).withTags([ 'wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa' ]).analyze()
    return violations
        .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
        .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`)
}

const EXPECTED_PALETTE = {
    light: { bg: 'rgb(244, 234, 212)', fg: 'rgb(10, 10, 10)' },
    dark: { bg: 'rgb(10, 10, 10)', fg: 'rgb(232, 222, 197)' },
}

for(const colorScheme of [ 'light', 'dark' ])
{
    test(`texto.html: tema ${colorScheme} real, contraste WCAG 2.2 AA, alternancia de tema e idioma EN`, { tag: '@smoke' }, async ({ page }) =>
    {
        const problems = monitor(page)
        await page.emulateMedia({ colorScheme })
        await page.goto('./texto.html')

        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Victor Neves')
        expect(await page.locator('article').count()).toBeGreaterThan(5)

        const colors = await page.evaluate(() =>
        {
            const s = getComputedStyle(document.body)
            return { bg: s.backgroundColor, fg: s.color }
        })
        expect(colors).toEqual(EXPECTED_PALETTE[colorScheme])
        expect(await serious(page)).toEqual([])

        // Alterna tema manualmente (2 estados) e garante persistencia em reload
        await page.locator('[data-action="theme"]').click()
        const opposite = colorScheme === 'light' ? 'dark' : 'light'
        const flippedColors = await page.evaluate(() =>
        {
            const s = getComputedStyle(document.body)
            return { bg: s.backgroundColor, fg: s.color }
        })
        expect(flippedColors).toEqual(EXPECTED_PALETTE[opposite])
        expect(await serious(page)).toEqual([])

        await page.reload()
        const persistedColors = await page.evaluate(() =>
        {
            const s = getComputedStyle(document.body)
            return { bg: s.backgroundColor, fg: s.color }
        })
        expect(persistedColors).toEqual(EXPECTED_PALETTE[opposite])

        // Alterna idioma para EN e revalida WCAG 2.2 AA
        await page.locator('[data-action="lang"]').click()
        await expect(page.locator('html')).toHaveAttribute('lang', 'en')
        expect(await serious(page)).toEqual([])

        expect(problems).toEqual([])
    })
}

test('texto.html sem JavaScript: conteudo pre-renderizado completo e acessivel', { tag: '@smoke' }, async ({ browser }) =>
{
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    const problems = monitor(page)

    await page.goto('./texto.html')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Victor Neves')
    expect(await page.locator('article').count()).toBeGreaterThan(5)
    expect(await page.locator('.vn-work-row').count()).toBe(8)
    await expect(page.locator('#trajetoria')).toBeVisible()
    await expect(page.locator('#projetos')).toBeVisible()
    await expect(page.locator('#contato')).toBeVisible()
    expect(problems).toEqual([])

    await context.close()
})

test('texto.html responsivo (320px, 390px, 1440px), zoom 200% e reduced-motion', async ({ page }) =>
{
    const problems = monitor(page)
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    await page.goto('./texto.html')

    for(const viewport of [
        { width: 320, height: 568 },
        { width: 390, height: 844 },
        { width: 1440, height: 900 },
    ])
    {
        await page.setViewportSize(viewport)
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
        expect(overflow, `Overflow horizontal em ${viewport.width}px`).toBe(false)
        expect(await serious(page)).toEqual([])
    }

    // Zoom de texto 200% em 1440px
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
    const zoomOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(zoomOverflow, 'Overflow horizontal no zoom 200%').toBe(false)
    await page.evaluate(() => { document.documentElement.style.fontSize = '' })

    // Preserva estado aberto do acordeao ao trocar idioma e trata clique rapido
    const group4 = page.locator('details.year-group[data-group="group4"]')
    await group4.locator('summary').click()
    await expect(group4).toHaveAttribute('open', '')

    const preloads = await page.locator('link[rel="preload"][as="font"]').evaluateAll((els) => els.map((e) => e.getAttribute('href') || ''))
    expect(preloads.some((h) => h.includes('schibsted-grotesk-') && !h.includes('italic'))).toBe(true)

    await page.locator('[data-action="lang"]').click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('details.year-group[data-group="group4"]')).toHaveAttribute('open', '')

    // Clique duplo rapido retorna com seguranca a pt-BR
    await page.locator('[data-action="lang"]').click()
    await page.locator('[data-action="lang"]').click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    expect(problems).toEqual([])
})
