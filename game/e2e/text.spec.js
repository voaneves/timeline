// Versao em texto: conteudo, troca de idioma e acessibilidade nos dois temas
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

for(const colorScheme of [ 'light', 'dark' ])
{
    test(`texto.html acessivel no tema ${colorScheme}`, async ({ page }) =>
    {
        const problems = monitor(page)
        await page.emulateMedia({ colorScheme })
        await page.goto('./texto.html')

        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Victor Neves')
        expect(await page.locator('article').count()).toBeGreaterThan(5)
        expect(await serious(page)).toEqual([])

        await page.getByRole('button', { name: 'English' }).click()
        await expect(page.locator('html')).toHaveAttribute('lang', 'en')
        expect(await serious(page)).toEqual([])

        expect(problems).toEqual([])
    })
}
