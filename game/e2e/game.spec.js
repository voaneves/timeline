// Fumaca do jogo: carrega, comeca pelo convite, dirige e abre o mapa sem nenhum erro
import { expect, test } from '@playwright/test'
import { monitor } from './lib/monitor.js'

test('carrega, comeca, dirige e abre o mapa', async ({ page }) =>
{
    const problems = monitor(page)
    await page.goto('./')

    const start = page.locator('.js-loading-start')
    await expect(start).toBeVisible()
    await start.click()
    await expect(page.locator('html')).toHaveClass(/is-started/)
    await expect(page.locator('.js-loading')).toHaveCount(0)

    // O velocimetro so sai do zero se fisica, entradas e loop de render estiverem vivos
    const speed = page.locator('.js-speedo-val')
    await expect(async () =>
    {
        await page.keyboard.down('KeyW')
        try { await expect(speed).not.toHaveText('0', { timeout: 15_000 }) }
        finally { await page.keyboard.up('KeyW') }
    }).toPass()

    const map = page.locator('.js-modal[data-name="map"]')
    await page.keyboard.press('KeyM')
    await expect(map).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(map).toBeHidden()

    // Um erro por quadro (fisica quebrada) so se acumula com o jogo rodando
    await page.waitForTimeout(5000)
    expect(problems).toEqual([])
})
