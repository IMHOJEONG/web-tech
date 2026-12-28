import { expect, test } from '@playwright/test'
import { assertArticleBody } from '../scripts/test-utils/assert-content-response.mjs'
import { articles } from './article-fixtures'

const remoteArticle = articles.find(({ name }) => name === 'remote HTML')!

test('English UI keeps the shared original and does not advertise a translation', async ({
    request,
    page,
}) => {
    const xml = await (await request.get('/sitemap.xml')).text()
    for (const article of articles) {
        const path = '/en' + article.path
        const response = await request.get(path, { maxRedirects: 0 })
        expect(response.status()).toBe(200)
        expect(response.headers().link ?? '').not.toMatch(/hreflang/i)
        const html = await response.text()
        assertArticleBody(html, article.paragraph, article.ending)
        const meta = await page.evaluate((text) => {
            const doc = new DOMParser().parseFromString(text, 'text/html')
            return {
                locale: doc.documentElement.lang,
                canonical: Array.from(
                    doc.querySelectorAll('link[rel=canonical]'),
                    (el) => el.getAttribute('href')
                ),
                og: doc
                    .querySelector('meta[property="og:url"]')
                    ?.getAttribute('content'),
                translation: !!doc.querySelector(
                    'link[rel=alternate][hreflang]'
                ),
                robots: doc
                    .querySelector('meta[name=robots]')
                    ?.getAttribute('content'),
                data: JSON.parse(
                    doc.querySelector('script[type="application/ld+json"]')
                        ?.textContent ?? '{}'
                ),
            }
        }, html)
        expect(meta.locale).toBe('en')
        expect(meta.canonical).toHaveLength(1)
        const url = meta.canonical[0]!
        expect(new URL(url).pathname).toBe('/ko' + article.path)
        expect(meta.og).toBe(url)
        expect(meta.translation).toBe(false)
        expect(meta.robots ?? '').not.toMatch(/noindex/i)
        expect(meta.data).toMatchObject({
            url,
            '@id': url + '#article',
            mainEntityOfPage: { '@id': url },
        })
        expect(xml).toContain('<loc>' + url + '</loc>')
        expect(xml).not.toContain(new URL(path, url).href)
    }
})

for (const mode of ['standard', 'scriptless']) {
    test.describe(mode, () => {
        test.use({ javaScriptEnabled: mode === 'standard' })

        test('shows a standalone publication date without an author', async ({
            page,
        }) => {
            const prefix = mode === 'standard' ? '/ko' : '/ko/read'
            const path = prefix + remoteArticle.path
            await page.goto(path)
            await expect(page).toHaveURL(path)
            const byline = page
                .getByRole('main')
                .locator('p')
                .filter({
                    has: page.locator('time[datetime="2026-09-18"]'),
                })
            await expect(byline).toBeVisible()
            await expect(byline).toHaveText('2026-09-18')
        })
    })
}

test('public discovery links agree with article HTML before hydration', async ({
    request,
}) => {
    const robots = await request.get('/robots.txt')
    expect(robots.status()).toBe(200)
    const rules = await robots.text()
    expect(rules).toContain('Allow: /_next/static/')
    expect(rules).toContain('Allow: /_next/image?')
    const directory = await request.get('/llms.txt')
    expect(directory.status()).toBe(200)
    expect(directory.headers()['content-type']).toContain('text/plain')
    const links = await directory.text()
    const sitemapResponse = await request.get('/sitemap.xml')
    expect(sitemapResponse.status()).toBe(200)
    const sitemap = await sitemapResponse.text()

    for (const article of articles) {
        const path = '/ko' + article.path
        for (const bot of [
            'OAI-SearchBot',
            'Googlebot',
            'bingbot',
            'Claude-SearchBot',
            'PerplexityBot',
            'Yeti',
            'Applebot',
        ]) {
            await test.step(article.name + ': ' + bot, async () => {
                const response = await request.get(path, {
                    headers: { 'User-Agent': bot },
                })
                expect(response.status()).toBe(200)
                expect(response.headers().link ?? '').not.toMatch(/hreflang/i)
                expect(response.headers()['x-robots-tag'] ?? '').not.toContain(
                    'noindex'
                )
                const html = await response.text()
                const canonical = html.match(
                    /<link rel="canonical" href="([^"]+)"/
                )?.[1]
                expect(canonical).toBeTruthy()
                expect(new URL(canonical!).pathname).toBe(path)
                expect(sitemap).toContain(`<loc>${canonical}</loc>`)
                expect(links).toContain(`[${article.title}](${canonical})`)
                const json = html.match(
                    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/
                )?.[1]
                expect(JSON.parse(json ?? '{}')).toMatchObject({
                    '@type': 'BlogPosting',
                    headline: article.title,
                    url: canonical,
                    isPartOf: { '@type': 'WebSite', name: 'HEAP-FORGE' },
                })
                expect(html).not.toMatch(/<meta name="robots"[^>]*noindex/i)
                assertArticleBody(html, article.paragraph, article.ending)
            })
        }
    }
})
