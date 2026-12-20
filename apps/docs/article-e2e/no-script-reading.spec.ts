import { expect, test } from '@playwright/test'
import { articles } from './article-fixtures.ts'

test.use({ javaScriptEnabled: false })

for (const locale of ['ko', 'en']) {
    const docs = '/' + locale + '/docs'

    test(`${locale} reader aliases stay on the reader route`, async ({
        page,
    }) => {
        const alias = `/${locale}/read/docs/article-e2e-remote`
        const remote = articles[2]!
        const canonical = `/${locale}/read${remote.path}`
        const navigations: string[] = []
        page.on('request', (req) => {
            if (req.isNavigationRequest() && req.frame() === page.mainFrame())
                navigations.push(new URL(req.url()).pathname)
        })
        await page.goto(alias)
        await expect(page).toHaveURL(canonical)
        await expect(
            page
                .locator('article.mdx-wrapper')
                .getByText(remote.ending, { exact: true })
        ).toBeVisible()
        expect(navigations).toEqual([alias, canonical])
    })

    test(`${locale} reader keeps a requested topic missing from the first catalog`, async ({
        page,
    }) => {
        for (const channel of ['web', 'mobile']) {
            const target = `/${locale}/read/${channel}`
            const topic = new URLSearchParams({ topic: 'unlisted & remote' })
            await page.goto(`/${locale}/${channel}?${topic}&unrelated=drop`)
            await expect(page).toHaveURL(`${target}?${topic}`)
            await expect(
                page.getByRole('main').locator('a[href*="/docs/"]:visible')
            ).not.toHaveCount(0)
            await page.goto(`/${locale}/${channel}?topic=react&topic=ios`)
            await expect(page).toHaveURL(target)
        }
    })

    test(
        locale + ' native search: results and article without scripts',
        async ({ page }) => {
            await page.goto(docs + '?q=React&section=web')
            await expect(page).toHaveURL(
                '/' + locale + '/read/docs?q=React&section=web'
            )
            const main = page.getByRole('main')
            const input = main.getByRole('searchbox')
            await expect(input).toBeEnabled()
            await expect(input).toHaveValue('React')
            const link = main.locator(
                'a[data-docs-index-card][href="/' +
                    locale +
                    articles[1]!.path +
                    '"]'
            )
            await expect(
                link.getByRole('heading', {
                    name: articles[1]!.title,
                    exact: true,
                })
            ).toBeVisible()
            await expect(link).toBeVisible()
            await input.fill('Remote article rendering probe')
            await input.press('Enter')
            await expect(page).toHaveURL(
                '/' + locale + '/read/docs?q=Remote+article+rendering+probe'
            )
            await expect(input).toHaveValue(articles[2]!.title)
            const remote = main.locator(
                'a[data-docs-index-card][href="/' +
                    locale +
                    articles[2]!.path +
                    '"]'
            )
            await expect(remote).toHaveCSS('opacity', '1')
            await remote.click()
            await expect(page).toHaveURL(
                '/' + locale + '/read' + articles[2]!.path
            )
            const article = page.locator('article.mdx-wrapper')
            await expect(
                article.getByText(articles[2]!.ending, { exact: true })
            ).toBeVisible()
            await expect(main).toHaveCount(1)
        }
    )

    test(
        locale + ' browse: pagination and feed without scripts',
        async ({ page }) => {
            await page.goto(docs)
            await expect(page).toHaveURL('/' + locale + '/read/docs')
            const main = page.getByRole('main')
            await expect(main.locator('[data-docs-index-card]')).toHaveCount(8)
            await main.getByRole('link', { name: '2', exact: true }).click()
            await expect(main.locator('a[aria-current="page"]')).toHaveText('2')
            await page.goto('/' + locale + '/feed')
            await expect(
                main.getByTestId('feed-lead-story').getByRole('link')
            ).toBeVisible()
            await expect(page.locator('[data-page-pending]')).toHaveCount(0)
        }
    )

    test(
        locale + ' public channels: visible links without a pending shell',
        async ({ page }) => {
            for (const path of ['', '/web', '/mobile', '/ui-ux']) {
                await page.goto('/' + locale + path)
                await expect(page).toHaveURL(
                    '/' + locale + '/read' + (path || '/home')
                )
                await expect(
                    page.getByRole('main').locator('a[href*="/docs/"]:visible')
                ).not.toHaveCount(0)
                await expect(page.locator('[data-page-pending]')).toHaveCount(0)
            }
        }
    )

    test(
        locale +
            ' empty search and unsupported routes never reveal article data',
        async ({ page }) => {
            await page.goto(
                docs + '?q=zznomatchxyz&redirect=https%3A%2F%2Fexample.invalid'
            )
            await expect(page).toHaveURL(
                '/' + locale + '/read/docs?q=zznomatchxyz'
            )
            await expect(
                page.getByRole('main').getByRole('heading', { level: 1 })
            ).toBeVisible()
            await expect(
                page
                    .getByRole('main')
                    .getByRole('link', { name: /.+/ })
                    .and(page.locator('a[href="/' + locale + '/docs"]'))
            ).toBeVisible()
            for (const path of [
                '/read/preview/web/article-e2e-remote',
                '/read/docs/web/never-a-published-article',
            ]) {
                const response = await page.goto('/' + locale + path)
                expect(response?.status()).toBe(404)
                await expect(
                    page.getByRole('main').getByRole('link')
                ).toHaveAttribute('href', '/' + locale + '/read/docs')
                await expect(
                    page.getByRole('heading', {
                        name:
                            locale === 'ko'
                                ? '요청한 문서를 찾지 못했습니다'
                                : 'Document not found',
                    })
                ).toBeVisible()
                await expect(page.locator('article.mdx-wrapper')).toHaveCount(0)
            }
        }
    )
    test(locale + ' category list without scripts', async ({ page }) => {
        await page.goto('/' + locale + '/category/fe/react')
        const main = page.getByRole('main')
        await expect(
            main.locator('a[href="/' + locale + articles[1]!.path + '"]')
        ).toBeVisible()
        await expect(page.locator('[data-page-pending]')).toHaveCount(0)
    })
    for (const article of articles) {
        test(locale + ' direct reading: ' + article.name, async ({ page }) => {
            await page.goto('/' + locale + article.path)
            await expect(page).toHaveURL('/' + locale + '/read' + article.path)
            const body = page.locator('article.mdx-wrapper')
            await expect(
                body.getByText(article.ending, { exact: true })
            ).toBeVisible()
            await expect(
                page.locator('meta[name="robots"][content*="noindex"]')
            ).toHaveCount(1)
            await expect(
                body.getByText(article.paragraph, { exact: true })
            ).toBeVisible()
            await expect(page.getByRole('main')).toHaveCount(1)
            await expect(page.locator('[data-page-pending]')).toHaveCount(0)
        })
    }
}
