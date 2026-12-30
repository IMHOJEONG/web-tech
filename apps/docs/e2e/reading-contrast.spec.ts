import { expect, test, type Locator, type Page } from '@playwright/test'
import { solidContrast } from '../ui-e2e/helpers/solid-contrast'
import { expectSettledMainLandmark } from './helpers/main-landmark'
import { holdPageCompletion } from './helpers/streamed-docs-index'

const categoryHref = '/ko/category/fe'

// The streamed fallback repeats the heading and caption, but has no group links.
function categoryCaption(page: Page) {
    return page
        .getByRole('main')
        .locator('section')
        .filter({ has: page.locator(`a[href="${categoryHref}"]:visible`) })
        .locator('p:has(+ h2)')
}

async function expectTheme(page: Page, theme: 'light' | 'dark') {
    await expect
        .poll(() =>
            page.locator('html').evaluate((el) => el.classList.contains('dark'))
        )
        .toBe(theme === 'dark')
}

async function expectReadable(text: Locator) {
    await expect(text).toBeVisible()
    await expect
        .poll(async () => (await solidContrast(text)).ratio, {
            message: `Text contrast on ${text} must reach 4.5:1`,
        })
        .toBeGreaterThanOrEqual(4.5)
}

async function expectCategoryContrast(page: Page, theme: 'light' | 'dark') {
    await expectSettledMainLandmark(page)
    await expectTheme(page, theme)
    const caption = categoryCaption(page)
    await expect(caption).toHaveCount(1)
    await expectReadable(caption)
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
            await expectTheme(page, theme)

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
            await expectCategoryContrast(page, theme)
            await page.goto('/ko/web')
            const main = await expectSettledMainLandmark(page)
            await expectTheme(page, theme)
            const active = main
                .getByTestId('hub-topic-filters')
                .locator('a[aria-current="true"]')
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

test.describe('category contrast readiness', () => {
    test.use({
        colorScheme: 'dark',
        contextOptions: { reducedMotion: 'reduce' },
    })

    test('only the streamed result supplies a measurable category caption', async ({
        page,
        baseURL,
    }) => {
        const target = new URL('/ko/category', baseURL).href
        const stream = await holdPageCompletion(page, target, {
            pending: 'category-index',
            readyHref: categoryHref,
        })
        try {
            const response = await page.goto(target, { waitUntil: 'commit' })
            if (!response) throw new Error('Missing category document response')
            const pending = page.getByTestId('content-pending')
            await expect(pending.locator('section p:has(+ h2)')).toBeVisible()
            await expect(categoryCaption(page)).toHaveCount(0)
            stream.release()
            await Promise.all([
                expect(response.finished()).resolves.toBeNull(),
                expectCategoryContrast(page, 'dark'),
            ])
        } finally {
            await stream.dispose()
        }
    })

    test('a readable neighboring caption cannot mask an unreadable group result', async ({
        page,
    }) => {
        await page.setContent(`
            <html class="dark">
            <main style="background:black;color:#747474">
                <section style="color:white"><p>Topics</p><h2>More</h2></section>
                <section><p>Groups</p><h2>Browse</h2><a href="${categoryHref}">FE</a></section>
            </main>
            </html>
        `)
        await expect(categoryCaption(page)).toHaveText('Groups')
        // 4.493:1 would pass if the measurement were rounded to one decimal.
        expect((await solidContrast(categoryCaption(page))).ratio).toBeCloseTo(
            4.493,
            3
        )
        await expect(expectCategoryContrast(page, 'dark')).rejects.toThrow(
            /must reach 4\.5:1/
        )
    })
})
