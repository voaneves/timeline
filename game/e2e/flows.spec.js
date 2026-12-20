// Fluxos de uso real: mergulho e volta, spam de teclas, idioma, teclado puro e movimento reduzido
import { expect, test } from '@playwright/test'
import { monitor } from './lib/monitor.js'

// Menos pixels por quadro: o render por software (SwiftShader) e o gargalo do CI; as checagens usam pixels CSS
test.use({ deviceScaleFactor: 0.5 })

const enter = async (page) =>
{
    await page.addInitScript(() => localStorage.setItem('ignition', '1'))
    await page.goto('./')
    await page.locator('.js-loading-start').click()
    await expect(page.locator('.js-loading')).toHaveCount(0)
}

test('fluxo: mergulho pelo mapa e volta pelo pin da superficie, sem erros', async ({ page }) =>
{
    // Sem GPU o cenario subaquatico roda a segundos por quadro: menos pixels e mais prazo
    test.setTimeout(720_000)
    await page.setViewportSize({ width: 640, height: 360 })
    const problems = monitor(page)
    await enter(page)

    const html = page.locator('html')
    const mapModal = page.locator('.js-modal[data-name="map"]')
    await page.keyboard.press('KeyM')
    await expect(mapModal).toBeVisible()
    await page.locator('.js-map-container .location.is-underwater-pin:visible').first().click()
    await expect(mapModal).toBeHidden()
    await expect(html).toHaveClass(/is-underwater/)

    // M e clique no mapa sao ignorados enquanto o mundo troca (is-transitioning),
    // e sem GPU a troca leva muitos segundos: espera ela acabar antes de agir
    const settled = () => expect(html).not.toHaveClass(/is-transitioning/, { timeout: 240_000 })
    await settled()

    // Volta pelo mapa (pin da superficie)
    await expect(async () =>
    {
        if(!await mapModal.isVisible())
            await page.keyboard.press('KeyM')
        await expect(mapModal).toBeVisible({ timeout: 10_000 })
    }).toPass({ timeout: 120_000 })
    await page.locator('.js-map-container .location.is-surface-pin:visible').first().click()
    await expect(html).not.toHaveClass(/is-underwater/, { timeout: 240_000 })
    await settled()

    await expect(mapModal).toBeHidden()
    expect(problems).toEqual([])
})

test('fluxo: spam de M e Esc nao deixa overlay preso nem inert inconsistente', async ({ page }) =>
{
    const problems = monitor(page)
    await enter(page)

    for(let i = 0; i < 20; i++)
    {
        await page.keyboard.press(i % 2 === 0 ? 'KeyM' : 'Escape')
        await page.waitForTimeout(30)
    }

    // Overlays visiveis nao podem estar inert; os ocultos precisam estar
    const consistent = () => page.evaluate(() =>
    {
        return [ ...document.querySelectorAll('.js-modal, .js-menu') ].every((el) =>
        {
            const visible = getComputedStyle(el).visibility !== 'hidden' && el.getClientRects().length > 0
            return !(visible && el.inert)
        })
    })

    // Fecha o que sobrou (Esc fecha o aberto; sem nada aberto, abre o menu e o proximo fecha)
    const mapModal = page.locator('.js-modal[data-name="map"]')
    const menu = page.locator('.js-menu')
    await expect(async () =>
    {
        if(await mapModal.isVisible() || await menu.isVisible())
            await page.keyboard.press('Escape')
        await expect(mapModal).toBeHidden({ timeout: 3_000 })
        await expect(menu).toBeHidden({ timeout: 3_000 })
    }).toPass()
    expect(await consistent()).toBe(true)

    await page.keyboard.press('KeyM')
    await expect(mapModal).toBeVisible()
    expect(await mapModal.evaluate((el) => el.inert)).toBe(false)
    await page.keyboard.press('Escape')
    await expect(mapModal).toBeHidden()
    expect(await mapModal.evaluate((el) => el.inert)).toBe(true)
    expect(problems).toEqual([])
})

test('fluxo: troca de idioma muda textos e html lang, e volta', async ({ page }) =>
{
    const problems = monitor(page)
    await enter(page)

    const html = page.locator('html')
    const mapTrigger = page.locator('.js-map-trigger')
    await expect(html).toHaveAttribute('lang', 'pt-BR')
    // O nome do botão vem do texto da dica (sem aria-label), então segue o idioma
    await expect(mapTrigger).toHaveAccessibleName('Mapa (M)')

    await page.keyboard.press('Escape')
    await expect(page.locator('.js-menu')).toBeVisible()
    await page.locator('.js-navigation-item[data-name="options"]').click()
    await page.locator('.js-language-toggle').click()
    await expect(html).toHaveAttribute('lang', 'en')
    // Com o menu aberto o HUD fica inert: o nome é conferido de menu fechado
    await page.keyboard.press('Escape')
    await expect(page.locator('.js-menu')).toBeHidden()
    await expect(mapTrigger).toHaveAccessibleName('Map (M)')

    await page.keyboard.press('Escape')
    await expect(page.locator('.js-menu')).toBeVisible()
    await page.locator('.js-navigation-item[data-name="options"]').click()
    await page.locator('.js-language-toggle').click()
    await expect(html).toHaveAttribute('lang', 'pt-BR')

    await page.keyboard.press('Escape')
    await expect(page.locator('.js-menu')).toBeHidden()
    await expect(mapTrigger).toHaveAccessibleName('Mapa (M)')
    expect(problems).toEqual([])
})

test('fluxo: so teclado, Enter abre o mapa a partir do gatilho e Esc devolve o foco', async ({ page }) =>
{
    const problems = monitor(page)
    await enter(page)

    const trigger = page.locator('.js-map-trigger')
    const mapModal = page.locator('.js-modal[data-name="map"]')

    // Tab ate o gatilho (so Tab real marca :focus-visible, que habilita devolver o foco)
    await expect(async () =>
    {
        await page.keyboard.press('Tab')
        await expect(trigger).toBeFocused({ timeout: 1_000 })
    }).toPass({ timeout: 30_000 })

    await page.keyboard.press('Enter')
    await expect(mapModal).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(mapModal).toBeHidden()
    await expect(trigger).toBeFocused()
    expect(problems).toEqual([])
})

test('fluxo: movimento reduzido carrega sem erros', async ({ page }) =>
{
    const problems = monitor(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await enter(page)

    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true)
    await expect(page.locator('html')).toHaveClass(/is-started/)

    // O jogo continua jogavel: mapa abre e fecha
    const mapModal = page.locator('.js-modal[data-name="map"]')
    await page.keyboard.press('KeyM')
    await expect(mapModal).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(mapModal).toBeHidden()
    await page.waitForTimeout(2000)
    expect(problems).toEqual([])
})
