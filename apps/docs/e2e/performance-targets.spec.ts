import { expect, test } from '@playwright/test'
import {
    checkArticle,
    checkTargets,
    defaults,
    origin,
} from '../scripts/performance-targets'

const path = '/ko/docs/example'
const url = origin + path
const sitemap = (...urls: string[]) =>
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls.map((value) => '<url><loc>' + value + '</loc></url>').join('') +
    '</urlset>'
const canonical = '<link rel="canonical" href="' + url + '">'
const body =
    '<article class="mdx-wrapper" data-offline-content>Example</article>'

test('both benchmarks require exactly one published original each', async ({
    page,
}) => {
    expect(new Set(defaults).size).toBe(2)
    const urls = defaults.map((target) => origin + target)
    await checkTargets(page, defaults, sitemap(...urls))
    await checkTargets(
        page,
        [path, '/en/docs/example', '/docs/example'],
        sitemap(url)
    )
    for (const xml of [
        sitemap(),
        sitemap(url, url),
        sitemap(url + '-other'),
        sitemap('https://example.org' + path),
        '<urlset>',
        '<html/>',
    ]) {
        await expect(checkTargets(page, [path], xml)).rejects.toThrow()
    }
    await expect(
        checkTargets(page, [path + '?q=example'], sitemap(url))
    ).rejects.toThrow(/paths/)
})

test('only the visible article at the requested address supplies the sample', async ({
    page,
}) => {
    await page.route('**/*', (route) =>
        route.fulfill({
            contentType: 'text/html',
            body:
                canonical +
                '<main><div hidden class="mdx-wrapper">Hidden</div>' +
                body +
                '</main>',
        })
    )
    for (const requested of [path, '/en/docs/example']) {
        await page.goto(origin + requested)
        await expect(await checkArticle(page, requested)).toHaveText('Example')
        await expect(await checkArticle(page, '/docs/example')).toHaveText(
            'Example'
        )
        await expect(checkArticle(page, path + '-other')).rejects.toThrow(
            /destination/
        )
    }
})

test('HTTP 200 alone cannot qualify not-found, stale or incomplete articles', async ({
    page,
}) => {
    await page.route('**/*', (route) =>
        route.fulfill({
            status: 200,
            contentType: 'text/html',
            body: '<meta name="robots" content="noindex"><main>Not found</main>',
        })
    )
    expect((await page.goto(url))?.status()).toBe(200)
    await expect(checkArticle(page, path)).rejects.toThrow(/metadata/)
    for (const head of [
        '',
        canonical + canonical,
        canonical.replace('example', 'other'),
        canonical + '<meta name="robots" content="NOINDEX, follow">',
    ]) {
        await page.setContent(head + '<main>' + body + '</main>')
        await expect(checkArticle(page, path)).rejects.toThrow(/metadata/)
    }
    for (const content of [
        '<div class="mdx-wrapper">Not found</div>',
        body + body,
        body.replace('Example', '<p data-offline-loading>Loading</p>'),
        body.replace('Example', ''),
    ]) {
        await page.setContent(canonical + '<main>' + content + '</main>')
        await expect(checkArticle(page, path)).rejects.toThrow(/ready article/)
    }
})
