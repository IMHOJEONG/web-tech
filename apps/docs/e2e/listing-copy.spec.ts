import { expect, test } from '@playwright/test'
import { readyDocsIndex, visibleDocsIndexFilters } from './helpers/docs-index'

test.describe('scriptless mobile search', () => {
    test.use({ javaScriptEnabled: false })

    test('discovery focus stays above the bottom navigation', async ({
        page,
        isMobile,
    }) => {
        test.skip(!isMobile, 'The bottom navigation is mobile only')
        await page.goto('/ko/docs?q=React&section=web')
        await page.waitForURL('**/ko/read/docs?q=React&section=web')
        const details = page.getByTestId('docs-index-discovery')
        const summary = details.locator(':scope > summary')
        const nav = page.getByTestId('mobile-bottom-nav')
        await expect(summary).toBeVisible()
        await expect(nav).toBeVisible()
        await page.evaluate(() => document.fonts.ready)

        for (let i = 0; i < 30; i++) {
            await page.keyboard.press('Tab')
            if (await summary.evaluate((el) => el === document.activeElement))
                break
        }
        await expect(summary).toBeFocused()
        await expect(summary).toBeInViewport({ ratio: 1 })
        const navTop = await nav.evaluate(
            (el) => el.getBoundingClientRect().top
        )
        await expect
            .poll(() =>
                summary.evaluate((el) => el.getBoundingClientRect().bottom)
            )
            .toBeLessThanOrEqual(navTop)
        await page.keyboard.press('Enter')
        await expect(details).toHaveAttribute('open')
    })
})

for (const locale of ['ko', 'en'] as const) {
    const ko = locale === 'ko'

    test(`${locale}: channels keep the result count and lead directly to articles`, async ({
        page,
    }) => {
        await page.goto(`/${locale}/mobile`)
        const results = page.getByTestId('hub-results')
        await expect(results.getByRole('link').first()).toBeVisible()
        const count = await results.locator(':scope > li').count()
        const heading = page.locator('#hub-results-title')
        await expect(heading).toHaveText(
            ko
                ? `전체 글 ${count}개`
                : `${count} ${count === 1 ? 'article' : 'articles'}`
        )
        await expect(heading).toHaveAttribute('aria-live', 'polite')
        await expect(
            page.locator('main:visible [data-hub-header] dt')
        ).toHaveText([ko ? '최근 업데이트' : 'Latest Update'])

        await page.goto(`/${locale}/ui-ux`)
        const featured = page.getByTestId('uiux-featured-articles')
        await expect(featured.getByRole('link').first()).toBeVisible()
        await expect(page.locator('main:visible h1')).toHaveText(
            ko ? 'UI/UX 설계' : 'UI/UX design'
        )
        await expect(page.locator('main:visible')).not.toContainText('// 04')
    })

    test(`${locale}: browsing shows one range and filtering shows one count`, async ({
        page,
    }) => {
        await page.goto(`/${locale}/docs`)
        const main = readyDocsIndex(page)
        const filters = visibleDocsIndexFilters(page)
        const summary = filters.locator('summary')
        const label = summary.locator(':scope > span').first()
        const results = main.getByTestId('docs-index-results')
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(
            ko ? '모든 글' : 'All articles'
        )
        await expect(results).toHaveAccessibleName(
            ko ? '전체 문서 목록' : 'Full document list'
        )
        await expect(label).toHaveText(
            ko ? /^전체 \d+개 중 1–8번째$/ : /^1–8 of \d+ articles$/
        )
        await expect(results.locator('#docs-index-results-title')).toHaveCSS(
            'position',
            'absolute'
        )
        await expect(results.locator('[data-docs-index-card]')).toHaveCount(8)
        await expect(
            results.getByText(/^(?:\d+[-–]\d+ (?:\/ 총|of)|전체 \d+개 중)/)
        ).toHaveCount(0)
        const total = Number(
            (await label.innerText()).match(ko ? /(\d+)개/ : /of (\d+)/)?.[1]
        )
        expect(total).toBeGreaterThan(8)
        const lastPage = Math.ceil(total / 8)
        const start = (lastPage - 1) * 8 + 1
        await page.goto(`/${locale}/docs?page=${lastPage}`)
        const range = start === total ? String(total) : `${start}–${total}`
        await expect(label).toHaveText(
            ko
                ? `전체 ${total}개 중 ${range}번째`
                : `${range} of ${total} articles`
        )
        await expect(results.locator('[data-docs-index-card]')).toHaveCount(
            total - start + 1
        )
        await page.goto(`/${locale}/docs?section=mobile`)
        await expect(
            results.locator('[data-docs-index-card]').first()
        ).toBeVisible()
        const count = await results.locator('[data-docs-index-card]').count()
        await expect(label).toHaveText(
            ko
                ? `글 ${count}개`
                : `${count} ${count === 1 ? 'article' : 'articles'}`
        )
        await expect(
            main.getByTestId('docs-index-active-filters')
        ).toContainText('Mobile')
        await summary.press('Enter')
        await expect(filters).toHaveAttribute('open')
        await expect(summary).toBeFocused()

        await page.goto(`/${locale}/docs?q=stream`)
        await expect(main.getByRole('heading', { level: 1 })).toContainText(
            'stream'
        )
        await expect(
            main.getByText('Search Results', { exact: true })
        ).toHaveCount(0)
        await expect(results.locator('article h3').first()).toBeVisible()
    })
}
