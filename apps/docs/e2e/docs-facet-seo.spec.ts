import { expect, test } from '@playwright/test'
import { openDocsIndexDiscovery } from './helpers/docs-index'

for (const locale of ['ko', 'en']) {
    const docs = '/' + locale + '/docs'
    const selected = '?q=React&section=web'
    const combined = selected + '&tag=react'
    const missing = '?q=React&section=mobile&tag=react'

    test(
        locale +
            ': facet URLs remain streamable and noindex, not the base list',
        async ({ request, page }) => {
            for (const query of [
                missing,
                '?section=mobile&tag=http&collection=browser-runtime',
                combined,
                '?q=zznomatchxyz',
                '?sort=title',
                '?collection=browser-runtime',
            ]) {
                const response = await request.get(docs + query, {
                    maxRedirects: 0,
                })
                expect(response.status()).toBe(200)
                const html = await response.text()
                expect(html).toContain(
                    '<meta name="robots" content="noindex, follow"'
                )
                expect(html).toContain('data-page-pending="docs"')
            }
            for (const query of ['', '?page=2']) {
                const response = await request.get(docs + query)
                expect(response.status()).toBe(200)
                expect(await response.text()).not.toContain(
                    '<meta name="robots" content="noindex'
                )
            }
            // Include collapsed controls and streamed fallback markup, not just visible links.
            const empty = await request.get(
                docs + '?section=mobile&tag=http&collection=browser-runtime'
            )
            const snapshot = await page.evaluate(
                (html) => {
                    const parsed = new DOMParser().parseFromString(
                        html,
                        'text/html'
                    )
                    const queries = new Set<string>()
                    for (const link of parsed.querySelectorAll('a[href]')) {
                        const href = link.getAttribute('href')
                        if (href && /^\/\w+\/docs\?/.test(href))
                            queries.add(href)
                    }
                    return {
                        queryCount: queries.size,
                        hasSuggestions: !!parsed.querySelector(
                            '[data-testid="docs-index-suggestions"]'
                        ),
                        cardCount: parsed.querySelectorAll(
                            '[data-docs-index-card]'
                        ).length,
                    }
                },
                await empty.text()
            )
            expect(snapshot.queryCount).toBeGreaterThan(0)
            expect(snapshot.queryCount).toBeLessThanOrEqual(12)
            expect(snapshot.hasSuggestions).toBe(true)
            expect(snapshot.cardCount).toBe(0)
        }
    )

    for (const enabled of [true, false]) {
        test.describe(locale + ' scripts=' + enabled, () => {
            test.use({ javaScriptEnabled: enabled })
            const list = enabled ? docs : '/' + locale + '/read/docs'
            test('compound facets are submitted, shareable and reversible', async ({
                page,
            }) => {
                await page.goto(docs + selected)
                await expect(page).toHaveURL(list + selected)
                await openDocsIndexDiscovery(page)
                const tags = page.getByTestId('content-tag-filters')
                await expect(tags.locator('a[href*="tag="]')).toHaveCount(0)
                await expect(
                    page
                        .getByTestId('content-collections')
                        .locator('a[href*="collection="]')
                ).toHaveCount(0)
                const tag = tags.getByRole('button', { name: /^#react / })
                await expect(tag).toBeVisible()
                await tag.press('Enter')
                await expect(page).toHaveURL(list + combined)
                await expect(
                    page.locator('main a[data-docs-index-card]').first()
                ).toBeVisible()
                await page.reload()
                await expect(tag).toHaveAttribute('aria-current', 'true')
                await page.goBack()
                await expect(page).toHaveURL(list + selected)
                await expect(
                    page.getByRole('main').getByRole('searchbox')
                ).toHaveValue('React')
                // The previous page has the same keyword, but two active facets.
                await expect(
                    page.locator(
                        'main:not([aria-busy]) [data-testid="docs-index-active-filters"] a'
                    )
                ).toHaveCount(1)
                await openDocsIndexDiscovery(page)
                const collection = page
                    .getByTestId('content-collections')
                    .getByRole('button', { name: /React.*Next.js/ })
                await expect(collection).toBeVisible()
                await collection.evaluate((button) =>
                    button.scrollIntoView({
                        block: 'center',
                        behavior: 'instant',
                    })
                )
                await collection.click()
                await expect(page).toHaveURL(
                    list + selected + '&collection=react-boundaries'
                )
                await expect(
                    page.locator('main a[data-docs-index-card]')
                ).toHaveCount(2)
            })

            test('shared empty selection retains query and recovers without broadening silently', async ({
                page,
            }) => {
                const response = await page.goto(docs + missing)
                expect(response?.status()).toBe(200)
                await expect(page).toHaveURL(list + missing)
                const main = page.getByRole('main')
                await expect(main).toHaveCount(1)
                await expect(main.getByRole('searchbox')).toHaveValue('React')
                await expect(
                    main.getByRole('heading', {
                        name:
                            locale === 'ko'
                                ? '조건에 맞는 문서가 없어요'
                                : 'No documents match these filters',
                    })
                ).toBeVisible()
                await expect(
                    main.locator('a[data-docs-index-card]')
                ).toHaveCount(0)
                const active = main.getByTestId('docs-index-active-filters')
                const alternatives = main.getByTestId('docs-index-suggestions')
                await expect(alternatives.getByRole('heading')).toHaveText(
                    locale === 'ko'
                        ? '필터를 넓히면 볼 수 있는 글'
                        : 'Articles available with fewer filters'
                )
                await expect(
                    alternatives.getByRole('link').first()
                ).toHaveAttribute('href', new RegExp('^/' + locale + '/docs/'))
                expect(
                    await alternatives.getByRole('link').count()
                ).toBeLessThanOrEqual(3)
                await expect(active.getByRole('link')).toHaveCount(2)
                await active.locator('a[href$="?q=React&tag=react"]').click()
                await expect(page).toHaveURL(list + '?q=React&tag=react')
                await expect(
                    page.locator('main a[data-docs-index-card]').first()
                ).toBeVisible()
                await expect(alternatives).toHaveCount(0)
            })

            test('a keyword miss offers published articles, not false matches', async ({
                page,
            }) => {
                await page.goto(docs + '?q=zznomatchxyz')
                await expect(page).toHaveURL(list + '?q=zznomatchxyz')
                const suggestions = page.getByTestId('docs-index-suggestions')
                await expect(suggestions.getByRole('heading')).toHaveText(
                    locale === 'ko' ? '최근에 올라온 글' : 'Recent articles'
                )
                await expect(suggestions.getByRole('link')).toHaveCount(3)
                await expect(
                    page.locator('main a[data-docs-index-card]')
                ).toHaveCount(0)
                await suggestions.getByRole('link').first().click()
                await expect(
                    page.locator('main article.mdx-wrapper')
                ).toBeVisible()
            })
        })
    }
}
