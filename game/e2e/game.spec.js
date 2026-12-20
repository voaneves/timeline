// Fumaca do jogo: carrega, comeca pelo convite, dirige e abre o mapa sem nenhum erro
import { expect, test } from '@playwright/test'
import { monitor } from './lib/monitor.js'

// Menos pixels por quadro: o render por software (SwiftShader) e o gargalo do CI; as checagens usam pixels CSS
test.use({ deviceScaleFactor: 0.5 })

test('carrega, comeca, dirige e abre o mapa', { tag: '@smoke' }, async ({ page }) =>
{
    const problems = monitor(page)
    // A abertura da primeira visita tem teste próprio (abaixo)
    await page.addInitScript(() => localStorage.setItem('ignition', '1'))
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

test('primeira visita: a abertura toca e uma tecla a pula', async ({ page }) =>
{
    const problems = monitor(page)
    await page.goto('./')
    await page.locator('.js-loading-start').click()

    const ignition = page.locator('.timeline-ignition')
    await expect(ignition).toBeVisible()
    await page.keyboard.press('Space')
    await expect(ignition).toHaveCount(0)
    await expect(page.locator('html')).not.toHaveClass(/is-ignition/)
    expect(problems).toEqual([])
})

test('acessibilidade: foco preso nos overlays, sem escape para HUD oculto, e pilha de Escape', async ({ page }) =>
{
    const problems = monitor(page)
    await page.addInitScript(() => localStorage.setItem('ignition', '1'))
    await page.goto('./')

    const start = page.locator('.js-loading-start')
    await expect(start).toBeVisible()

    for(let i = 0; i < 4; i++)
    {
        await page.keyboard.press('Tab')
        const escaped = await page.evaluate(() =>
        {
            const el = document.activeElement
            return !el || (!el.closest('.js-loading') && el !== document.body)
        })
        expect(escaped).toBe(false)
    }

    await start.click()
    await expect(page.locator('.js-loading')).toHaveCount(0)

    const menu = page.locator('.js-menu')
    await page.keyboard.press('Escape')
    await expect(menu).toBeVisible()

    for(let i = 0; i < 5; i++)
    {
        await page.keyboard.press('Tab')
        const insideMenu = await page.evaluate(() => Boolean(document.activeElement?.closest('.js-menu')))
        expect(insideMenu).toBe(true)
    }

    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()

    const mapModal = page.locator('.js-modal[data-name="map"]')
    await page.keyboard.press('KeyM')
    await expect(mapModal).toBeVisible()

    for(let i = 0; i < 4; i++)
    {
        await page.keyboard.press('Tab')
        const insideMap = await page.evaluate(() => Boolean(document.activeElement?.closest('.js-modal[data-name="map"]')))
        expect(insideMap).toBe(true)
    }

    await page.keyboard.press('Escape')
    await expect(mapModal).toBeHidden()
    await expect(menu).toBeHidden()
    expect(problems).toEqual([])
})

test('robustez: resize extremo, rever abertura pelo menu e teleporte para distritos', async ({ page }) =>
{
    const problems = monitor(page)
    await page.addInitScript(() => localStorage.setItem('ignition', '1'))
    await page.goto('./')

    await page.locator('.js-loading-start').click()
    await expect(page.locator('.js-loading')).toHaveCount(0)

    await page.setViewportSize({ width: 20, height: 900 })
    await page.waitForTimeout(500)
    await page.setViewportSize({ width: 1440, height: 1 })
    await page.waitForTimeout(500)
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.waitForTimeout(500)

    const menu = page.locator('.js-menu')
    await page.keyboard.press('Escape')
    await expect(menu).toBeVisible()

    await page.locator('[data-home-action="ignition"]').click()
    await expect(menu).toBeHidden()

    const ignition = page.locator('.timeline-ignition')
    await expect(ignition).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(ignition).toHaveCount(0)
    await expect(menu).toBeHidden()

    // Abrir mapa, teleportar para um distrito e acionar R
    const mapModal = page.locator('.js-modal[data-name="map"]')
    await page.keyboard.press('KeyM')
    await expect(mapModal).toBeVisible()
    await page.locator('.js-map-container .location.is-district-pin').first().click()
    await expect(mapModal).toBeHidden()
    await page.keyboard.press('KeyR')
    await page.waitForTimeout(500)

    expect(problems).toEqual([])
})

test('falha de asset: exibe card de recuperacao com link para texto.html', async ({ page }) =>
{
    const logs = []
    page.on('console', (msg) => logs.push(msg.text()))
    await page.route('**/areas/areas*.glb*', (route) => route.fulfill({ status: 404, body: 'Not Found' }))

    await page.goto('./')
    const fallback = page.locator('.js-fatal-fallback')
    await expect(fallback).toBeVisible()
    await expect(fallback.locator('a[href="./texto.html"]')).toBeVisible()
    expect(logs.some((line) => line.includes('areas/areas'))).toBe(true)
})

test('subaquatico sob demanda: mergulha pelo mapa e volta a superficie', async ({ page }) =>
{
    // Sem GPU o cenario subaquatico roda a segundos por quadro: menos pixels e mais prazo
    test.setTimeout(420_000)
    await page.setViewportSize({ width: 640, height: 360 })
    const problems = monitor(page)
    const uwResponses = []
    page.on('response', (res) =>
    {
        if(res.url().includes('UnderwaterWorld'))
            uwResponses.push(res.url())
    })

    await page.addInitScript(() => localStorage.setItem('ignition', '1'))
    await page.goto('./')

    await page.locator('.js-loading-start').click()
    await expect(page.locator('.js-loading')).toHaveCount(0)
    expect(uwResponses).toEqual([])

    const mapModal = page.locator('.js-modal[data-name="map"]')
    await page.keyboard.press('KeyM')
    await expect(mapModal).toBeVisible()

    await page.locator('.js-map-container .location.is-underwater-pin:visible').first().click()
    await expect(mapModal).toBeHidden()
    await expect(page.locator('html')).toHaveClass(/is-underwater/)
    expect(uwResponses.length).toBeGreaterThan(0)
    await expect(page.locator('.js-underwater-hud')).toBeVisible()

    // Aguardar fim do fade antes de retornar à superfície
    const surfaceBtn = page.locator('.js-surface-trigger')
    await expect(surfaceBtn).toBeVisible()
    await expect(async () =>
    {
        await surfaceBtn.click()
        await expect(page.locator('html')).not.toHaveClass(/is-underwater/, { timeout: 8_000 })
    }).toPass()

    expect(problems).toEqual([])
})

test('mobile portrait 390x844 (G6): carrega, entra pelo convite e abre mapa/menu sem erros', async ({ browser }) =>
{
    const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        locale: 'pt-BR',
    })
    const page = await context.newPage()
    const problems = monitor(page)

    try
    {
        await page.addInitScript(() => localStorage.setItem('ignition', '1'))
        await page.goto('./')

        const start = page.locator('.js-loading-start')
        await expect(start).toBeVisible()
        await start.tap()
        await expect(page.locator('.js-loading')).toHaveCount(0)

        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect(overflow).toBeLessThanOrEqual(1)

        const zoneBtn = page.locator('.js-zone-hud')
        await expect(zoneBtn).toBeVisible()

        // Sem GPU o primeiro toque as vezes cai antes de o HUD aceitar eventos: tenta de novo
        const mapModal = page.locator('.js-modal[data-name="map"]')
        await expect(async () =>
        {
            if(!await mapModal.isVisible())
                await zoneBtn.tap({ timeout: 5000 })
            await expect(mapModal).toBeVisible({ timeout: 5000 })
        }).toPass({ timeout: 60000 })
        await mapModal.locator('.js-close').tap()
        await expect(mapModal).toBeHidden()

        const menuBtn = page.locator('.js-menu-trigger')
        await expect(menuBtn).toBeVisible()
        await menuBtn.tap()

        const menu = page.locator('.js-menu')
        await expect(menu).toBeVisible()
        // Abaixo de 640 px o rotulo "Voltar" some so visualmente e segue dando nome ao botao
        await expect(menu.locator('.js-close')).toHaveAccessibleName('Voltar')
        await menu.locator('.js-close').tap()
        await expect(menu).toBeHidden()

        expect(problems).toEqual([])
    }
    finally
    {
        await context.close()
    }
})

test('onda1: mapa sem colisoes de rotulos, pin Formacao/marco e troca de idioma para EN sem vazamentos', async ({ page }) =>
{
    const problems = monitor(page)
    await page.addInitScript(() => localStorage.setItem('ignition', '1'))
    await page.goto('./')

    await page.locator('.js-loading-start').click()
    await expect(page.locator('.js-loading')).toHaveCount(0)

    const countLabelOverlaps = async () => page.evaluate(() =>
    {
        const boxes = [ ...document.querySelectorAll('.js-map-container .location') ]
            .filter(el => el.style.display !== 'none')
            .map(el =>
            {
                const r = el.querySelector('.name').getBoundingClientRect()
                return { name: el.querySelector('.name').textContent.trim(), l: r.left, r: r.right, t: r.top, b: r.bottom }
            })
        const hits = []
        for(let i = 0; i < boxes.length; i++)
        {
            for(let j = i + 1; j < boxes.length; j++)
            {
                const a = boxes[i], b = boxes[j]
                if(Math.min(a.r, b.r) > Math.max(a.l, b.l) && Math.min(a.b, b.b) > Math.max(a.t, b.t))
                    hits.push(`${a.name} <> ${b.name}`)
            }
        }
        return hits
    })

    const mapModal = page.locator('.js-modal[data-name="map"]')
    await page.keyboard.press('KeyM')
    await expect(mapModal).toBeVisible()
    // O layout dos rotulos roda em requestAnimationFrame, que sem GPU demora
    await expect.poll(countLabelOverlaps).toEqual([])

    // Legenda sincronizada inclui Capitulo e 2026 (Agora)
    await expect(page.locator('.js-map-legend .is-chapter')).toBeVisible()
    await expect(page.locator('.js-map-legend .is-now')).toBeVisible()

    // Pin Formacao leva ao marco dedicado (HUD mostra FORMACAO, nao Ilha Costeira)
    await page.locator('.js-map-container .location.is-chapter-pin:visible').click()
    await expect(mapModal).toBeHidden()
    await expect(page.locator('.js-zone-name')).toContainText(/Formação|Education/i)

    // Trocar idioma para EN e validar aria-labels + badge do menu + mapa EN sem colisoes
    await page.keyboard.press('Escape')
    const menu = page.locator('.js-menu')
    await expect(menu).toBeVisible()
    await page.locator('.js-navigation-item[data-name="options"]').click()
    await page.locator('.js-language-toggle').click()

    await expect(page.locator('.js-menu-cycle')).toHaveText(/DAY|DUSK|NIGHT|DAWN|ABYSS/)

    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await expect(page.locator('.js-zone-name')).toContainText('Education')
    // Os gatilhos tiram o nome da dica traduzida (sem aria-label); com o menu aberto o HUD fica inert
    await expect(page.locator('.js-menu-trigger')).toHaveAccessibleName('Menu (Esc)')
    await expect(page.locator('.js-map-trigger')).toHaveAccessibleName('Map (M)')
    await expect(page.locator('.js-audio-trigger')).toHaveAccessibleName('Toggle audio (L)')

    await page.keyboard.press('KeyM')
    await expect(mapModal).toBeVisible()
    // O layout dos rotulos roda em requestAnimationFrame, que sem GPU demora
    await expect.poll(countLabelOverlaps).toEqual([])

    expect(problems).toEqual([])
})
