import { expect, test, type Page } from '@playwright/test'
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

function markup(content: string) {
    return canonical + '<main>' + body.replace('Example', content) + '</main>'
}

async function openFixture(page: Page, content: string) {
    await page.route('**/*', (route) => {
        if (route.request().url() === url)
            return route.fulfill({
                contentType: 'text/html',
                body: markup(content),
            })
        if (route.request().url() === origin + '/diagram.svg')
            return route.fulfill({
                contentType: 'image/svg+xml',
                body: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="16"><rect width="24" height="16"/></svg>',
            })
        return route.fulfill({ status: 404, body: '' })
    })
    await page.goto(url)
}

test('layout boxes and non-rendered text are not article content', async ({
    page,
}) => {
    await openFixture(page, '<div style="height:24px"></div>')
    const article = page.locator('article')
    await expect(article).toBeVisible()
    await expect(checkArticle(page, path)).rejects.toThrow(/ready article/)
    await page.setContent(
        markup(`
            <div style="height:24px">
                <p style="display:contents"> &nbsp; </p><br>
                <span hidden>Hidden</span>
                <span style="opacity:0">Transparent</span>
            </div>
            <style>p { color: red }</style>
            <script type="application/json">{"count":1}</script>
        `)
    )
    await expect(checkArticle(page, path)).rejects.toThrow(/ready article/)
    await article.locator('p').evaluate((el) => {
        el.textContent = '본문'
    })
    await expect(await checkArticle(page, path)).toBeVisible()
})

test('an ordinary image alone counts only inside the article', async ({
    page,
}) => {
    await openFixture(page, '<img alt="" src="/diagram.svg">')
    const image = page.locator('img')
    await image.evaluate((el: HTMLImageElement) => el.decode())
    await expect(await checkArticle(page, path)).toBeVisible()
    await page.locator('article').evaluate((el) => {
        el.style.minHeight = '32px'
        el.after(el.querySelector('img')!)
    })
    await expect(image).toBeVisible()
    await expect(checkArticle(page, path)).rejects.toThrow(/ready article/)
})

test('an image-only article needs a loaded image with visible dimensions', async ({
    page,
}) => {
    await openFixture(
        page,
        '<figure style="min-height:32px"><picture><source srcset="/diagram.svg"><img alt="" src="/missing.svg"></picture></figure>'
    )
    const img = page.locator('article img')
    await img.evaluate((el: HTMLImageElement) => el.decode())
    await expect(await checkArticle(page, path)).toBeVisible()
    for (const style of [
        'width:0',
        'visibility:hidden',
        'opacity:0',
        'display:none',
    ]) {
        await img.evaluate((el, css) => el.setAttribute('style', css), style)
        await expect(checkArticle(page, path)).rejects.toThrow(/ready article/)
    }
})

test('broken images and their alt text do not qualify as a loaded article', async ({
    page,
}) => {
    await openFixture(
        page,
        '<img alt="Diagram" width="120" height="90" src="/missing.svg">'
    )
    const img = page.locator('article img')
    await expect(img).toBeVisible()
    await expect(img).toHaveJSProperty('complete', true)
    await expect(img).toHaveJSProperty('naturalWidth', 0)
    await expect(checkArticle(page, path)).rejects.toThrow(/ready article/)
})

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
