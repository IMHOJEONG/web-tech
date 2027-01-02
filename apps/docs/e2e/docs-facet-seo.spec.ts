import { expect, test } from '@playwright/test'
import { openDocsIndexDiscovery } from './helpers/docs-index'
import { expectSearchNavigation } from './helpers/search-navigation'

for (const locale of ['ko', 'en']) {
    const docs = '/' + locale + '/docs'
    const selected = '?q=React&section=web'
    const combined = selected + '&tag=react'
    const missing = '?q=React&section=mobile&tag=react'

    test(
        locale + ': list canonical and alternates follow the displayed page',
        async ({ page, request }) => {
            for (const [query, suffix] of [
                ['', ''],
                ['?page=1', ''],
                ['?page=2', '?page=2'],
                ['?page=02&utm_source=test', '?page=2'],
            ] as const) {
                const response = await request.get(docs + query)
                expect(response.status()).toBe(200)
                expect(response.headers().link ?? '').not.toMatch(/hreflang/i)
                const links = await page.evaluate(
                    (html) => {
                        const doc = new DOMParser().parseFromString(
                            html,
                            'text/html'
                        )
                        return Array.from(
                            doc.querySelectorAll(
                                'link[rel=canonical], link[rel=alternate][hreflang], meta[property="og:url"]'
                            ),
                            (el) => [
                                el.getAttribute('hreflang') ??
                                    el.getAttribute('rel') ??
                                    'og',
                                new URL(
                                    el.getAttribute('href') ??
                                        el.getAttribute('content')!
                                ).href,
                            ]
                        )
                    },
                    await response.text()
                )
                const origin = new URL(links[0]![1]!).origin
                expect(links.sort()).toEqual(
                    [
                        ['canonical', origin + docs + suffix],
                        ['og', origin + docs + suffix],
                        ['ko', origin + '/ko/docs' + suffix],
                        ['en', origin + '/en/docs' + suffix],
                    ].sort()
                )
            }
            await page.goto(docs + '?page=9999')
            const last = await page
                .locator('main:visible nav [aria-current="page"]')
                .innerText()
            expect(Number(last)).toBeGreaterThan(1)
            expect(Number(last)).toBeLessThan(9999)
            const canonical = await page
                .locator('link[rel=canonical]')
                .getAttribute('href')
            expect(new URL(canonical!).search).toBe('?page=' + last)
        }
    )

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
                expect(response.headers().link ?? '').not.toMatch(/hreflang/i)
                const html = await response.text()
                expect(html).not.toMatch(
                    /<link rel="canonical"|<link rel="alternate" hrefLang=/i
                )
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
                baseURL,
            }) => {
                await expectSearchNavigation(
                    page,
                    new URL(list + selected, baseURL),
                    async () => {
                        const response = await page.goto(docs + selected)
                        expect(response?.status()).toBe(200)
                    }
                )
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
                await expectSearchNavigation(
                    page,
                    new URL(list + combined, baseURL),
                    () => tag.press('Enter')
                )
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
                const destination = new URL(
                    list + selected + '&collection=react-boundaries',
                    baseURL
                )
                await expectSearchNavigation(page, destination, () =>
                    collection.click()
                )
                await expect(
                    page.locator('main a[data-docs-index-card]')
                ).toHaveCount(2)
                expect(page.url()).toBe(destination.href)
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
