import { expect, test } from '@playwright/test'
import { openDocsIndexDiscovery } from './helpers/docs-index'
import {
    expectSearchNavigation,
    prepareReadingIndex,
} from './helpers/search-navigation'

for (const locale of ['ko', 'en']) {
    test(`${locale}: recommended queries lead to real results, including from a miss`, async ({
        page,
        request,
    }) => {
        const path = `/${locale}/docs`
        const nav = page.getByRole('main').getByRole('navigation', {
            name: locale === 'ko' ? '추천 검색어' : 'Suggested searches',
        })
        await page.goto(path + '?q=no-match-empty-state-20260923')
        await expect(nav).toBeVisible()
        const links = await nav
            .getByRole('link')
            .evaluateAll((nodes) =>
                nodes.map((node) => node.getAttribute('href') ?? '')
            )
        expect(links).toContain(path + '?q=React')
        await page.goto(path)
        await openDocsIndexDiscovery(page)
        await expect(nav).toBeVisible()
        await expect(nav.getByRole('link')).toHaveCount(links.length)
        const response = await request.get('/api/search/suggestions?q=')
        expect(response.ok()).toBe(true)
        const { suggestions } = await response.json()
        expect(suggestions).toContain('React')
        const targets = new Set<string>()
        for (const [index, href] of links.entries()) {
            expect(href).toMatch(new RegExp('^' + path + '\\?q='))
            await expect(nav.getByRole('link').nth(index)).toHaveAttribute(
                'href',
                href
            )
            targets.add(href)
        }
        for (const term of suggestions) {
            targets.add(path + '?q=' + encodeURIComponent(term))
        }
        for (const href of targets) {
            await page.goto(href)
            await expect(
                page
                    .getByTestId('docs-index-results')
                    .locator('[data-docs-index-card]')
                    .first(),
                href
            ).toBeVisible()
        }
    })

    test(`${locale}: empty search has landmarks, suggestions and a working recovery link`, async ({
        page,
    }) => {
        await page.goto(`/${locale}/docs?q=no-match-empty-state-20260923`)
        const main = page.getByRole('main')
        await expect(main).toHaveCount(1)
        await expect(main).toHaveAttribute('id', 'main-content')
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(
            locale === 'ko' ? '검색 결과가 없어요' : 'No matching documents'
        )
        if (locale === 'en') await expect(main).not.toContainText(/[가-힣]/)
        const suggestions = main.getByRole('navigation', {
            name: locale === 'ko' ? '추천 검색어' : 'Suggested searches',
        })
        await expect(
            suggestions.getByRole('link', { name: 'React', exact: true })
        ).toHaveAttribute('href', `/${locale}/docs?q=React`)
        await suggestions
            .getByRole('link', { name: 'React', exact: true })
            .click()
        await expect(page).toHaveURL(new RegExp(`/${locale}/docs\\?q=React$`))
        await expect(main.getByRole('heading', { level: 1 })).toContainText(
            'React'
        )

        await page.goBack()
        const recovery = main.getByRole('link', {
            name: locale === 'ko' ? '전체 문서로 돌아가기' : 'Back to all docs',
            exact: true,
        })
        await recovery.focus()
        await page.keyboard.press('Enter')
        await expect(page).toHaveURL(new RegExp(`/${locale}/docs$`))
        await expect(main).toHaveCount(1)
    })

    for (const javaScriptEnabled of [true, false]) {
        test.describe(`${locale} scripts=${javaScriptEnabled}`, () => {
            test.use({ javaScriptEnabled })
            test('correct a miss from the keyboard without losing the search context', async ({
                page,
                request,
                baseURL,
            }) => {
                const query = 'no-match-empty-state-20260923'
                const docs = `/${locale}/docs`
                const list = javaScriptEnabled ? docs : `/${locale}/read/docs`
                if (
                    !javaScriptEnabled &&
                    process.env.NODE_ENV !== 'production'
                ) {
                    await test.step('prepare the development reading route', () =>
                        prepareReadingIndex(request, locale))
                }
                await expectSearchNavigation(
                    page,
                    new URL(`${list}?q=${query}`, baseURL),
                    async () => {
                        const response = await page.goto(`${docs}?q=${query}`)
                        expect(response?.status()).toBe(200)
                    }
                )
                const main = page.getByRole('main')
                const heading = main.getByRole('heading', { level: 1 })
                const emptyTitle =
                    locale === 'ko'
                        ? '검색 결과가 없어요'
                        : 'No matching documents'
                await expect(heading).toHaveText(emptyTitle)
                await expect(
                    page.locator('meta[name="robots"]')
                ).toHaveAttribute('content', 'noindex, follow')
                const form = main.getByRole('search', {
                    name:
                        locale === 'ko'
                            ? '문서 목록 검색'
                            : 'Search document index',
                })
                const input = form.getByRole('searchbox', {
                    name: locale === 'ko' ? '검색어' : 'Search query',
                })
                await expect(form).toHaveAttribute('method', /^get$/i)
                await expect(form).toHaveAttribute('action', docs)
                await expect(input).toBeEnabled()
                await expect(input).toHaveValue(query)
                await expect(input).not.toBeFocused()
                await input.fill('React')
                await expectSearchNavigation(
                    page,
                    new URL(list + '?q=React', baseURL),
                    () => input.press('Enter')
                )
                await expect(heading).toContainText('React')
                await expect(
                    main.locator('a[data-docs-index-card]').first()
                ).toBeVisible()
                if (javaScriptEnabled) {
                    await page.goBack()
                    await expect(page).toHaveURL(`${list}?q=${query}`)
                    await expect(heading).toHaveText(emptyTitle)
                    await expect(input).toHaveValue(query)
                }
            })
        })
    }

    test(`${locale}: long empty query stays readable without page overflow`, async ({
        page,
    }) => {
        if (test.info().project.use.isMobile) {
            await page.setViewportSize({ width: 320, height: 800 })
        }
        const keyword = 'qzxjvkwpnz'.repeat(30)
        await page.goto(`/${locale}/docs?q=${keyword}`)
        const main = page.getByRole('main')
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(
            locale === 'ko' ? '검색 결과가 없어요' : 'No matching documents'
        )
        await expect(main).not.toContainText(keyword)
        const form = main.getByRole('search')
        const input = form.getByRole('searchbox')
        await expect(input).toHaveValue(keyword.slice(0, 40))
        // An overflow-hidden field can clip both controls without widening the page.
        expect(
            await input.evaluate((element) => element.clientWidth)
        ).toBeGreaterThanOrEqual(96)
        await expect(form.getByRole('button')).toBeInViewport({ ratio: 1 })
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= window.innerWidth
            )
        ).toBe(true)
    })
}
