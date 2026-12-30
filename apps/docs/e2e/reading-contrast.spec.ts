import { expect, test, type Locator } from '@playwright/test'
import { solidContrast } from '../ui-e2e/helpers/solid-contrast'

async function expectReadable(text: Locator) {
    await expect(text).toBeVisible()
    await expect
        .poll(async () => (await solidContrast(text)).ratio, {
            message: `Text contrast on ${text} must reach 4.5:1`,
        })
        .toBeGreaterThanOrEqual(4.5)
}

for (const theme of ['light', 'dark'] as const) {
    test.describe(theme, () => {
        test.use({ colorScheme: theme })

        test.beforeEach(async ({ page }) => {
            await page.emulateMedia({ reducedMotion: 'reduce' })
            expect(
                await page.evaluate(
                    () => matchMedia('(prefers-reduced-motion: reduce)').matches
                )
            ).toBe(true)
        })

        test('article text, links and TOC retain contrast', async ({
            page,
        }) => {
            await page.goto('/ko/docs/web/javascript-event-loop-runtime')
            await expect(page.locator('main .mdx-wrapper')).toBeVisible()
            await expect
                .poll(() =>
                    page
                        .locator('html')
                        .evaluate((el) => el.classList.contains('dark'))
                )
                .toBe(theme === 'dark')

            const count = page.locator('summary:visible .tabular-nums').first()
            await expectReadable(count)

            // Exercise the renderer CSS without relying on prose in the current corpus.
            await page.evaluate(() => {
                const sample = document.createElement('article')
                sample.className = 'mdx-wrapper'
                sample.id = 'contrast-sample'
                const paragraph = document.createElement('p')
                const link = document.createElement('a')
                link.href = '#contrast-sample'
                link.textContent = 'Reference'
                const code = document.createElement('code')
                code.textContent = 'queueMicrotask()'
                paragraph.append(link, ' ', code)
                sample.append(paragraph)
                document.body.append(sample)
            })
            const link = page.locator('#contrast-sample a')
            await expectReadable(page.locator('#contrast-sample code'))
            await expectReadable(link)
            await expect(link).toHaveCSS('text-decoration-line', 'underline')
            await link.hover()
            await expect(link).toHaveCSS('opacity', '1')
            await expectReadable(link)
        })

        test('category captions and active topic are legible', async ({
            page,
        }) => {
            await page.goto('/ko/category')
            await expectReadable(
                page.locator('main section p:has(+ h2)').first()
            )
            await page.goto('/ko/web')
            const active = page
                .locator('main nav a[aria-current="true"]')
                .first()
            await expectReadable(active)
            await active.hover()
            await active.evaluate(async (el) => {
                await Promise.all(
                    el.getAnimations().map((animation) => animation.finished)
                )
            })
            await expectReadable(active)
        })

        test('search suggestions retain contrast on a tinted background', async ({
            page,
        }) => {
            await page.goto('/ko/docs?tag=react')
            const suggestions = page
                .getByTestId('docs-index-discovery')
                .locator('nav a[href*="/docs?q="]')
            await expectReadable(suggestions.first())
        })

        test('about badges and static page labels are legible', async ({
            page,
        }) => {
            await page.goto('/ko/about')
            const badges = page.locator('main article .rounded-full')
            await expect(badges).toHaveCount(3)
            for (const badge of await badges.all()) await expectReadable(badge)
            await expectReadable(
                page.getByTestId('about-author').getByRole('link')
            )
            await page.goto('/ko/terms')
            await expectReadable(page.locator('main p').first())
        })
    })
}
