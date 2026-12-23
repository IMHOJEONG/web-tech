import { expect, test } from '@playwright/test'
import { articles } from './article-fixtures'

test('public discovery links agree with article HTML before hydration', async ({
    request,
}) => {
    const article = articles.find(({ name }) => name === 'remote HTML')!
    const path = '/ko' + article.path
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

    for (const bot of [
        'OAI-SearchBot',
        'Googlebot',
        'bingbot',
        'Claude-SearchBot',
        'PerplexityBot',
        'Yeti',
        'Applebot',
    ]) {
        await test.step(bot, async () => {
            const response = await request.get(path, {
                headers: { 'User-Agent': bot },
            })
            expect(response.status()).toBe(200)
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
            const markup = html.replace(
                /<script\b[^>]*>[\s\S]*?<\/script>/gi,
                ''
            )
            expect(markup).not.toMatch(/<meta name="robots"[^>]*noindex/i)
            expect(markup).toContain(article.ending)
        })
    }
})
