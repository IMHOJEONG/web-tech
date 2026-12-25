import { expect, test } from '@playwright/test'
import {
    observeArticleLoad,
    hasPaintedSvg,
    installArticleObservers,
    assessMeasurement,
} from '../scripts/article-load-health'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { renderArticleContent } from '../lib/render-article-content'
import { sanitizeRemoteHtml } from '../lib/remote-html-sanitizer'
import { normalizeRemoteArticleHtml } from '../widgets/article-detail/model/normalize-remote-article-html'
import { filterTocItems } from '../widgets/article-toc/model/toc-items'

test('saved remote fragments still select their original DOM targets', async ({
    page,
}) => {
    const { content } = normalizeRemoteArticleHtml(
        sanitizeRemoteHtml(
            '<a name="install-1">Original</a><h2>Install</h2><h2>Install</h2><h2 id="&nbsp;custom&nbsp;">Custom</h2>'
        )
    )
    await page.route('https://example.test/**', (route) =>
        route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: content,
        })
    )
    await page.goto('https://example.test/article#install-1')
    await expect(page.locator('a:target')).toHaveText('Original')
    await page.goto('https://example.test/article#%C2%A0custom%C2%A0')
    await expect(page.locator('h2:target')).toHaveText('Custom')
})

test('native remote TOC links preserve whitespace even when a stripped ID exists', async ({
    page,
}) => {
    const remote = normalizeRemoteArticleHtml(
        sanitizeRemoteHtml(
            '<div id="foo">Other</div><h2 id="foo ">Space</h2><h2 id="a\tb\r\nc">Break</h2>'
        )
    )
    const links = remote.toc
        .map(({ href, value }) => `<a href="${href}">${value}</a>`)
        .join('')
    await page.route('https://example.test/**', (route) =>
        route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: links + remote.content,
        })
    )
    await page.goto('https://example.test/article')
    for (const title of ['Space', 'Break']) {
        await page.getByRole('link', { name: title }).click()
        await expect(page.locator('h2:target')).toHaveText(title)
        await page.reload()
        await expect(page.locator('h2:target')).toHaveText(title)
    }
})

test('a legacy duplicate fragment belongs to the authored ID, not the new TOC target', async ({
    page,
}) => {
    const remote = normalizeRemoteArticleHtml(
        sanitizeRemoteHtml('<h2>Install</h2><div id="install">Authored</div>')
    )
    await page.route('https://example.test/**', (route) =>
        route.fulfill({
            contentType: 'text/html; charset=utf-8',
            body: remote.content,
        })
    )
    await page.goto('https://example.test/article#install')
    await expect(page.locator('[id="install"]')).toHaveCount(1)
    await expect(page.locator('div:target')).toHaveText('Authored')
    expect(remote.toc[0]!.href).toBe('#install-1')
    await page.goto('https://example.test/article' + remote.toc[0]!.href)
    await expect(page.locator('h2:target')).toHaveText('Install')
})

for (const failure of ['http-503', 'net::ERR_FAILED'] as const) {
    test(
        'main stylesheet failure invalidates CLS: ' + failure,
        async ({ page }) => {
            const { readHealth, readNetwork } = observeArticleLoad(page)
            await page.route('https://example.test/**', (route) => {
                if (route.request().resourceType() === 'document')
                    return route.fulfill({
                        contentType: 'text/html',
                        body: '<link rel="stylesheet" href="/_next/static/css/app.css"><main><article class="mdx-wrapper">Body</article></main>',
                    })
                return failure === 'http-503'
                    ? route.fulfill({ status: 503, body: '' })
                    : route.abort('failed')
            })
            const response = await page.goto('https://example.test/article')
            const health = await readHealth()
            expect(health.bodyReady).toBe(true)
            const result = assessMeasurement(
                { status: response?.status(), errors: [], health, cls: 0.015 },
                readNetwork()
            )
            expect(result).toMatchObject({
                valid: false,
                cls: null,
                issues: ['resource-failure'],
            })
            expect(result.health.failures).toContainEqual({
                resource: 'stylesheet',
                reason: failure,
            })
            expect(result.health.httpWarnings).toEqual([])
        }
    )
}

test('an embedded frame stylesheet failure stays diagnostic', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    await page.route('https://example.test/**', (route) => {
        if (route.request().resourceType() === 'stylesheet')
            return route.fulfill({ status: 503, body: '' })
        return route.fulfill({
            contentType: 'text/html',
            body:
                route.request().frame() === page.mainFrame()
                    ? '<main><article class="mdx-wrapper">Body</article></main><iframe src="/frame"></iframe>'
                    : '<link rel="stylesheet" href="/frame.css">',
        })
    })
    await page.goto('https://example.test/article')
    const result = assessMeasurement(
        { status: 200, errors: [], health: await readHealth(), cls: 0.015 },
        readNetwork()
    )
    expect(result).toMatchObject({
        valid: true,
        cls: 0.015,
        health: { httpWarnings: ['stylesheet:http-503'], failures: [] },
    })
})

test('optional HTTP failure keeps CLS while a required script failure invalidates it', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    await page.route('https://example.test/**', (route) =>
        route.request().resourceType() === 'document'
            ? route.fulfill({
                  contentType: 'text/html',
                  body: '<main><article class="mdx-wrapper">Body</article></main>',
              })
            : route.fulfill({ status: 503, body: '' })
    )
    await page.goto('https://example.test/article')
    const row = {
        status: 200,
        errors: [],
        health: await readHealth(),
        cls: 0.015,
    }
    await page.evaluate(async () => {
        await fetch('/optional')
    })
    expect(assessMeasurement(row, readNetwork())).toMatchObject({
        valid: true,
        cls: 0.015,
        issues: [],
        health: { httpWarnings: ['fetch:http-503'] },
    })
    await expect(
        page.addScriptTag({ url: 'https://example.test/_next/static/app.js' })
    ).rejects.toThrow()
    expect(assessMeasurement(row, readNetwork())).toMatchObject({
        valid: false,
        cls: null,
        issues: ['resource-failure'],
        health: {
            httpWarnings: ['fetch:http-503'],
            failures: expect.arrayContaining([
                { resource: 'app-script', reason: 'http-503' },
            ]),
        },
    })
})

async function bundleRemoteToc(
    remote: ReturnType<typeof normalizeRemoteArticleHtml>
) {
    const bundle = await build({
        stdin: {
            contents: `
                import { createRoot } from 'react-dom/client'
                import Toc from '../widgets/article-toc/ui/toc'
                createRoot(document.getElementById('toc')).render(<Toc toc={${JSON.stringify(remote.toc)}} />)
            `,
            resolveDir: fileURLToPath(new URL('.', import.meta.url)),
            loader: 'tsx',
        },
        bundle: true,
        write: false,
        jsx: 'automatic',
    })
    return bundle.outputFiles[0]!.text
}

test.describe('native bookmarks without JavaScript', () => {
    test.use({ javaScriptEnabled: false })

    test('saved heading and name links retain their previous owners', async ({
        page,
    }) => {
        const source = sanitizeRemoteHtml(
            '<a name="install">Named</a><h2>Install</h2><a name="install-1">Legacy</a><h2>Install</h2>'
        )
        // The previous renderer gave both headings the unsuffixed slug.
        const before = source.replaceAll('<h2>', '<h2 id="install">')
        const { content, toc } = normalizeRemoteArticleHtml(source)
        await page.route('https://example.test/**', (route) =>
            route.fulfill({
                contentType: 'text/html; charset=utf-8',
                body: route.request().url().includes('/before')
                    ? before
                    : content,
            })
        )
        for (const version of ['before', 'after']) {
            const url = 'https://example.test/' + version
            await page.goto(url + '#install')
            await expect(page.locator('h2:first-of-type:target')).toHaveText(
                'Install'
            )
            await page.reload()
            await expect(page.locator('h2:first-of-type:target')).toHaveText(
                'Install'
            )
            await page.goto(url + '#install-1')
            await expect(page.locator('a:target')).toHaveText('Legacy')
            await page.reload()
            await expect(page.locator('a:target')).toHaveText('Legacy')
        }
        expect(toc.map(({ href }) => href)).toEqual(['#install', '#install-2'])
        await page.goto('https://example.test/after' + toc[1]!.href)
        await expect(page.locator('h2:nth-of-type(2):target')).toHaveText(
            'Install'
        )
    })

    test('saved percent alias and new TOC link reach the same heading', async ({
        page,
    }) => {
        const source = sanitizeRemoteHtml(
            '<h2 id="%">Percent</h2><div id="%25">Other</div>'
        )
        const { content, toc } = normalizeRemoteArticleHtml(source)
        await page.route('https://example.test/**', (route) =>
            route.fulfill({
                contentType: 'text/html; charset=utf-8',
                body: route.request().url().includes('/before')
                    ? source
                    : content,
            })
        )
        await page.goto('https://example.test/before#%')
        await expect(page.locator('h2:target')).toHaveText('Percent')
        const url = 'https://example.test/after'
        await page.goto(url + '#%')
        const alias = page.locator('h2 > span.mdx-heading-alias:target')
        await expect(alias).toHaveAttribute('id', '%')
        await page.reload()
        await expect(alias).toHaveAttribute('id', '%')
        const heading = page.locator('h2:has(> span.mdx-heading-alias:target)')
        await expect(heading).toHaveText('Percent')
        const parentId = await heading.getAttribute('id')
        expect(parentId).toBeTruthy()
        expect(toc[0]!.href).toBe('#' + parentId)
        await page.goto(url + toc[0]!.href)
        await expect(page.locator('h2:target')).toHaveText('Percent')
        await expect(page.locator('h2:target')).toHaveAttribute('id', parentId!)
        await page.reload()
        await expect(page.locator('h2:target')).toHaveText('Percent')
        await expect(page.locator('h2:target')).toHaveAttribute('id', parentId!)
        await page.goto(url + '#%25')
        await expect(page.locator('div:target')).toHaveText('Other')
        await page.reload()
        await expect(page.locator('div:target')).toHaveText('Other')
    })

    test('saved bookmarks survive numbering encoded duplicate headings', async ({
        page,
    }) => {
        const original = sanitizeRemoteHtml(
            '<h2 id="café-1">Original</h2><h2 id="caf%C3%A9">One</h2><h2 id="caf%C3%A9">Two</h2><a name="café-2">Named</a>'
        )
        const { content, toc } = normalizeRemoteArticleHtml(original)
        await page.route('https://example.test/**', (route) =>
            route.fulfill({
                contentType: 'text/html; charset=utf-8',
                body: route.request().url().includes('/before')
                    ? original
                    : content,
            })
        )
        for (const version of ['before', 'after']) {
            for (const [hash, label] of [
                ['#caf%C3%A9-1', 'Original'],
                ['#caf%C3%A9-2', 'Named'],
            ] as const) {
                await page.goto('https://example.test/' + version + hash)
                await expect(page.locator(':target')).toHaveText(label)
                await page.reload()
                await expect(page.locator(':target')).toHaveText(label)
            }
        }
        expect(toc).toHaveLength(3)
        for (const { href, value } of toc) {
            await page.goto('https://example.test/after' + href)
            await expect(page.locator('h2:target')).toHaveText(value)
        }
    })
})

test('encoded remote targets agree on TOC click, reload and direct entry', async ({
    page,
}) => {
    const remote = normalizeRemoteArticleHtml(
        sanitizeRemoteHtml(
            '<div id="api%2520v1">Other</div><h2 id="api%20v1">API</h2><h2 id="%">Percent</h2><div id="%25">Other</div>'
        )
    )
    const body = `<!doctype html><style>article > * {height:120vh}</style>
        <div class="article-content-grid" data-toc-count="2"><main id="main-content">
        <div id="toc" data-testid="article-mobile-toc"></div>
        <article class="mdx-wrapper" data-offline-content>${remote.content}</article>
        </main></div>`
    const script = await bundleRemoteToc(remote)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.route('https://example.test/**', (route) =>
        route.fulfill({ contentType: 'text/html; charset=utf-8', body })
    )
    for (const { value, href } of remote.toc) {
        await page.goto('https://example.test/read/' + value)
        await page.addScriptTag({ content: script })
        await page.getByRole('link', { name: value, exact: true }).click()
        await expect.poll(() => new URL(page.url()).hash).toBe(href)
        await expect(
            page.getByRole('heading', { name: value, exact: true })
        ).toBeInViewport()
        await expect(
            page.locator('nav a[aria-current="location"]')
        ).toHaveAttribute('href', href)
        await page.reload()
        await expect(page.locator('article h2:target')).toHaveText(value)
        await page.goto('https://example.test/direct/' + value + href)
        await expect(page.locator('article h2:target')).toHaveText(value)
    }
    await page.goto('https://example.test/original#api%20v1')
    await expect(page.locator('article h2:target')).toHaveText('API')
    await page.goto('https://example.test/original#api%2520v1')
    await expect(page.locator('article div:target')).toHaveText('Other')
})

test('repeated remote headings navigate to distinct targets with one current link', async ({
    page,
}) => {
    const remote = normalizeRemoteArticleHtml(
        sanitizeRemoteHtml('<h2>Install</h2><h2>Install</h2>')
    )
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setContent(`<style>h2 {height: 120vh}</style>
        <div class="article-content-grid" data-toc-count="2">
            <main id="main-content">
                <div id="toc" data-testid="article-mobile-toc"></div>
                <article class="mdx-wrapper" data-offline-content>${remote.content}</article>
            </main>
        </div>`)
    const { readHealth } = observeArticleLoad(page)
    await page.addScriptTag({ content: await bundleRemoteToc(remote) })
    const links = page.getByRole('link', { name: 'Install', exact: true })
    await expect(links).toHaveCount(2)
    const current = page.locator('nav a[aria-current="location"]')
    for (const [index, hash] of [
        [1, '#install-1'],
        [0, '#install'],
    ] as const) {
        await expect(links.nth(index)).toHaveAttribute('href', hash)
        await links.nth(index).click()
        await expect.poll(() => new URL(page.url()).hash).toBe(hash)
        await expect(page.locator('article h2').nth(index)).toBeInViewport()
        await expect(current).toHaveCount(1)
        await expect(current).toHaveAttribute('href', hash)
        expect(await readHealth()).toMatchObject({ toc: 'active', issues: [] })
    }
})

test('TOC eligibility follows the renderer, not the depth of headings with IDs', async ({
    page,
}) => {
    const { readHealth } = observeArticleLoad(page)
    const remote = normalizeRemoteArticleHtml(
        '<h1>Title</h1><h5 id="deep">Deep</h5><h6 id="last">Last</h6>'
    )
    const count = filterTocItems(remote.toc).length
    expect(count).toBe(0)
    await page.setContent(`<div class="article-content-grid" data-toc-count="${count}">
        <main><article class="mdx-wrapper">${remote.content}</article></main>
    </div>`)
    const grid = page.locator('.article-content-grid')
    await expect(page.locator('h5[id], h6[id]')).toHaveCount(2)
    expect(await readHealth()).toMatchObject({ toc: 'absent', issues: [] })
    // Older deployments do not yet expose a count.
    await grid.evaluate((el) => el.removeAttribute('data-toc-count'))
    expect((await readHealth()).toc).toBe('absent')
    // The same headings can be eligible in a locally rendered article.
    await grid.evaluate((el) => el.setAttribute('data-toc-count', '2'))
    expect(await readHealth()).toMatchObject({
        toc: 'missing',
        issues: ['toc-missing'],
    })
})

test('TOC discovery ignores sanitized disclosures inside the article', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    const remote = normalizeRemoteArticleHtml(
        sanitizeRemoteHtml(`
            <div data-testid="article-mobile-toc" data-reading-secondary>
                <details><summary>Example</summary></details>
            </div>
            <div class="article-content-grid">
                <aside data-reading-secondary>
                    <details><summary>More</summary></details>
                </aside>
            </div>`)
    )
    await page.setContent(`<div class="article-content-grid" data-toc-count="0">
        <main><article class="mdx-wrapper">${remote.content}</article></main>
    </div>`)
    await expect(
        page.locator('article [data-testid="article-mobile-toc"] details')
    ).toBeVisible()
    await expect(
        page.locator('article .article-content-grid > aside details')
    ).toBeVisible()

    const grid = page.locator('body > .article-content-grid')
    const measure = async () =>
        assessMeasurement(
            { status: 200, errors: [], health: await readHealth(), cls: 0.015 },
            readNetwork()
        )
    const absent = {
        valid: true,
        cls: 0.015,
        health: { toc: 'absent' },
        issues: [],
    }
    expect(await measure()).toMatchObject(absent)
    await grid.evaluate((el) => el.setAttribute('data-toc-count', '1'))
    expect(await measure()).toMatchObject({
        valid: false,
        cls: null,
        issues: ['toc-missing'],
    })

    // Legacy pages have no count. Even hidden disclosures must not imply a TOC.
    await grid.evaluate((el) => el.removeAttribute('data-toc-count'))
    await page.locator('article details').evaluateAll((nodes) => {
        for (const node of nodes) node.setAttribute('hidden', '')
    })
    expect(await measure()).toMatchObject(absent)
})

test('TOC discovery still checks both renderer slots without a count', async ({
    page,
}) => {
    const { readHealth } = observeArticleLoad(page)
    for (const mobile of [true, false]) {
        const panel = `<details><summary>Contents</summary>
            <nav><a data-toc-depth="2" href="#intro">Intro</a></nav>
        </details>`
        await page.setContent(`<div class="article-content-grid">
            ${mobile ? '' : `<aside><div>${panel}</div></aside>`}
            <main>
                ${mobile ? `<div data-testid="article-mobile-toc">${panel}</div>` : ''}
                <article class="mdx-wrapper">Body</article>
            </main>
        </div>`)
        expect((await readHealth()).issues).toEqual(['toc-inactive'])
        await page
            .locator('nav a')
            .evaluate((el) => el.setAttribute('aria-current', 'location'))
        expect(await readHealth()).toMatchObject({ toc: 'active', issues: [] })
        await page.locator('details').evaluate((el) => el.remove())
        expect((await readHealth()).issues).toEqual(['toc-missing'])
    }
})

// Reproduce the pre-count layout with both TOC panels deliberately removed.
function legacyLayout(body: string, count: number) {
    const mainClass = count ? 'min-w-0' : 'min-w-0 lg:col-span-2'
    return `<div class="article-content-grid">
        <main class="${mainClass}"><article class="mdx-wrapper">${body}</article></main>
    </div>`
}

test('legacy TOC distinguishes native JSX from missing Markdown navigation', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    for (const [content, expected] of [
        ['<h2 id="intro">Intro</h2>', 0],
        ['## Intro', 1],
    ] as const) {
        const rendered = await renderArticleContent(
            { contentFormat: 'mdx', content },
            { codeHighlight: false }
        )
        const count = filterTocItems(rendered.toc).length
        expect(count).toBe(expected)
        const body = renderToStaticMarkup(
            createElement(Fragment, null, rendered.content)
        )
        await page.setContent(legacyLayout(body, count))
        await expect(page.locator('h2#intro')).toHaveText('Intro')
        const health = await readHealth()
        expect(
            assessMeasurement(
                { status: 200, errors: [], health, cls: 0.015 },
                readNetwork()
            )
        ).toMatchObject({
            valid: expected === 0,
            cls: expected ? null : 0.015,
            health: { toc: expected ? 'missing' : 'absent', bodyReady: true },
            issues: expected ? ['toc-missing'] : [],
        })
    }
})

test('legacy TOC detection ignores empty headings without hiding a later target', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    const empty = '<h2 id="empty"></h2><h3 id="blank"><span>&nbsp; </span></h3>'
    const measure = async (headings: string, expected: number) => {
        const remote = normalizeRemoteArticleHtml(headings + '<p>Body</p>')
        const count = filterTocItems(remote.toc).length
        expect(count).toBe(expected)
        await page.setContent(legacyLayout(remote.content, count))
        const health = await readHealth()
        return assessMeasurement(
            { status: 200, errors: [], health, cls: 0.015 },
            readNetwork()
        )
    }

    expect(await measure(empty, 0)).toMatchObject({
        valid: true,
        cls: 0.015,
        health: { toc: 'absent', bodyReady: true },
        issues: [],
    })
    expect(
        await measure(empty + '<h4 id="real"><em>Real</em></h4>', 1)
    ).toMatchObject({
        valid: false,
        cls: null,
        health: { toc: 'missing', bodyReady: true },
        issues: ['toc-missing'],
    })
})

test('article prose ignores non-content text without certifying a zero CLS', async ({
    page,
}) => {
    await page.goto('about:blank')
    const { finishMeasurement, readNetwork } = observeArticleLoad(page)
    for (const markup of [
        '<style>p { color: red }</style>',
        '<script type="application/json">{"example":true}</script>',
        '<noscript>Fallback</noscript>',
        '<template><p>Placeholder</p></template>',
        '<title>Metadata</title>',
        '<iframe>Frame fallback</iframe>',
        '<canvas>Canvas fallback</canvas>',
        '<audio>Audio fallback</audio>',
        '<video>Video fallback</video>',
        '<datalist><option>Suggestion</option></datalist>',
        '<svg width="60" height="60"><foreignObject width="0" height="0"><p>Not painted</p></foreignObject></svg>',
        '<details><summary></summary><style>p { color: red }</style></details>',
    ]) {
        await page.setContent(
            `<main><article class="mdx-wrapper">${markup}</article></main>`
        )
        await page.evaluate(() => {
            Object.assign(window, {
                __articleMetrics: () => ({ cls: 0, lcp: null }),
            })
        })
        const sample = await finishMeasurement()
        expect
            .soft(
                assessMeasurement(
                    { ...sample, status: 200, errors: [] },
                    readNetwork()
                ),
                markup
            )
            .toMatchObject({
                valid: false,
                cls: null,
                issues: ['body-not-ready'],
            })
    }
})

test('article prose leaves styled inline SVG eligibility to the paint probe', async ({
    page,
}) => {
    let probes = 0
    const { readHealth } = observeArticleLoad(page, (...args) => {
        probes++
        return hasPaintedSvg(...args)
    })
    for (const fill of ['none', 'red']) {
        await page.setContent(`<main><article class="mdx-wrapper">
            <style>rect { fill: ${fill} }</style>
            <svg width="60" height="60"><rect width="40" height="40"/></svg>
        </article></main>`)
        expect.soft(await readHealth(), fill).toMatchObject({
            bodyReady: fill === 'red',
            issues: fill === 'red' ? [] : ['body-not-ready'],
        })
    }
    expect(probes).toBe(2)
})

test('article prose retains closed disclosures and escaped code examples', async ({
    page,
}) => {
    const { readHealth } = observeArticleLoad(page)
    await page.setContent(`<main><article class="mdx-wrapper">
        <details><summary></summary><p>Read this after expanding.</p></details>
    </article></main>`)
    await expect(page.locator('article p')).toBeHidden()
    expect(await readHealth()).toMatchObject({ bodyReady: true, issues: [] })
    await expect(page.locator('details')).toHaveJSProperty('open', false)
    await page.setContent(`<main><article class="mdx-wrapper">
        <pre><code>&lt;style&gt;p { color: red }&lt;/style&gt;</code></pre>
    </article></main>`)
    expect(await readHealth()).toMatchObject({ bodyReady: true, issues: [] })
})

test('inline SVG alone can make a runtime MDX article ready', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    const rendered = await renderArticleContent(
        {
            contentFormat: 'mdx',
            content:
                '<svg width="160" height="90" viewBox="0 0 160 90" role="img" aria-label="Chart"><rect width="160" height="90" fill="orange" /></svg>',
        },
        { codeHighlight: false }
    )
    const body = renderToStaticMarkup(
        createElement(Fragment, null, rendered.content)
    )
    await page.setContent(`<div class="article-content-grid" data-toc-count="0">
        <main><h1>Title</h1><article class="mdx-wrapper">${body}</article></main>
    </div>`)
    await expect(page.locator('article svg rect')).toBeVisible()
    await expect(page.locator('article')).toHaveText('')
    const check = async (ready: boolean) => {
        const health = await readHealth()
        expect(
            assessMeasurement(
                { status: 200, errors: [], health, cls: 0.015 },
                readNetwork()
            )
        ).toMatchObject({
            valid: ready,
            cls: ready ? 0.015 : null,
            health: { bodyReady: ready, toc: 'absent' },
            issues: ready ? [] : ['body-not-ready'],
        })
    }
    await check(true)
    const article = page.locator('article')
    await article.evaluate((el) =>
        el.insertAdjacentHTML('beforeend', '<span data-offline-loading></span>')
    )
    await check(false)
    await page.locator('[data-offline-loading]').evaluate((el) => el.remove())
    for (const css of ['display:none', 'opacity:0', 'width:0']) {
        await page.locator('article svg').evaluate((el, style) => {
            el.setAttribute('style', style)
        }, css)
        await check(false)
    }
    await page
        .locator('article svg')
        .evaluate((el) => el.removeAttribute('style'))
    for (const inner of [
        '',
        '<title>Chart</title><desc>No rendered shapes</desc>',
        '<defs><rect width="60" height="20"/></defs>',
        '<rect width="60" height="20" visibility="hidden"/>',
        '<rect width="60" height="20" fill="none"/>',
        '<rect width="60" height="20" fill="rgba(255, 0, 0, 0)"/>',
        '<g opacity="0"><circle cx="20" cy="20" r="10"/></g>',
        '<rect width="0" height="20"/>',
        '<path d="M1 1 H60" stroke="red" stroke-opacity="0"/>',
    ]) {
        await page.locator('article svg').evaluate((el, html) => {
            el.innerHTML = html
        }, inner)
        await check(false)
    }
    await page.locator('article svg').evaluate((el) => {
        el.innerHTML =
            '<rect width="0" height="0"/><path d="M1 1 H60" stroke="red"/>'
    })
    await check(true)
})

test('inline SVG requires a filled region or a renderable stroke', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    const cases = [
        ['<path d="M10 10 L90 60"/>', false],
        ['<polyline points="10,10 90,60"/>', false],
        ['<polygon points="10,10 50,35 90,60"/>', false],
        ['<path d="M10 10 L90 60 Z"/>', false],
        ['<rect width="0" height="60" stroke="black"/>', false],
        ['<rect width="60" height="0" stroke="black"/>', false],
        [
            '<rect width="0" height="60" transform="rotate(30)" stroke="black"/>',
            false,
        ],
        ['<circle cx="50" cy="50" r="0" stroke="black"/>', false],
        ['<path fill-rule="evenodd" d="M10 10H90V90Z M10 10H90V90Z"/>', false],
        ['<ellipse cx="50" cy="50" rx="0" ry="30" stroke="black"/>', false],
        ['<ellipse cx="50" cy="50" rx="30" ry="0" stroke="black"/>', false],
        ['<path d="M10 10 H90" stroke="black"/>', true],
        ['<line x1="10" y1="10" x2="10" y2="90" stroke="black"/>', true],
        ['<polyline points="10,10 90,60" stroke="black"/>', true],
        ['<path d="M10 10 L90 60 L10 60 Z"/>', true],
        ['<polyline points="10,10 90,60 10,60"/>', true],
        ['<path d="M10 10 Q80 10 80 80 Z"/>', true],
        ['<path style="d:path(&quot;M10 10H90V90Z&quot;)"/>', true],
        ['<polygon points="10,10 90,60 10,60"/>', true],
    ] as const
    for (const [shape, ready] of cases) {
        await page.setContent(`<div class="article-content-grid" data-toc-count="0">
            <main><article class="mdx-wrapper">
                <svg width="100" height="100">${shape}</svg>
            </article></main>
        </div>`)
        const health = await readHealth()
        expect
            .soft(
                assessMeasurement(
                    { status: 200, errors: [], health, cls: 0.015 },
                    readNetwork()
                ),
                shape
            )
            .toMatchObject({
                valid: ready,
                cls: ready ? 0.015 : null,
                health: { bodyReady: ready },
                issues: ready ? [] : ['body-not-ready'],
            })
    }
})

test('inline SVG readiness follows paint, clipping and the rendered viewport', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    const cases = [
        [
            'transparent gradient',
            '<rect class="fade" width="80" height="80"/>',
            false,
        ],
        [
            'visible gradient',
            '<rect fill="url(#color)" width="80" height="80"/>',
            true,
        ],
        [
            'empty clip',
            '<g clip-path="url(#empty)"><rect width="80" height="80"/></g>',
            false,
        ],
        [
            'partial clip',
            '<rect clip-path="url(#corner)" width="80" height="80"/>',
            true,
        ],
        ['round cap', '<path class="dot" d="M50 50L50 50"/>', true],
        [
            'square cap',
            '<path stroke="red" stroke-width="10" stroke-linecap="square" d="M50 50L50 50"/>',
            true,
        ],
        [
            'butt cap',
            '<path stroke="red" stroke-width="10" d="M50 50L50 50"/>',
            false,
        ],
        ['empty path', '<path class="dot" d=""/>', false],
        [
            'collapsed dot',
            '<path class="dot" transform="scale(0)" d="M50 50L50 50"/>',
            false,
        ],
        [
            'distant subpath',
            '<path d="M10 10H90V90H10Z M1000000 1000000h1"/>',
            true,
        ],
        [
            'outside viewport',
            '<rect x="200" y="200" width="80" height="80"/>',
            false,
        ],
        [
            'nested in empty clip',
            '<g clip-path="url(#empty)"><svg><circle r="20"/></svg></g>',
            false,
        ],
    ] as const
    for (const [label, shape, ready] of cases) {
        await page.setContent(`<style>
            .fade { fill: url(#fade) }
            .dot { stroke: red; stroke-width: 10; stroke-linecap: round }
        </style><div class="article-content-grid" data-toc-count="0">
            <main><article class="mdx-wrapper">
                <svg width="100" height="100" viewBox="0 0 100 100">
                    <defs>
                        <linearGradient id="fade"><stop stop-opacity="0"/></linearGradient>
                        <linearGradient id="color"><stop stop-color="red"/></linearGradient>
                        <clipPath id="empty"/>
                        <clipPath id="corner"><rect width="20" height="20"/></clipPath>
                    </defs>
                    ${shape}
                </svg>
            </article></main>
        </div>`)
        const health = await readHealth()
        expect
            .soft(
                assessMeasurement(
                    { status: 200, errors: [], health, cls: 0.015 },
                    readNetwork()
                ),
                label
            )
            .toMatchObject({
                valid: ready,
                cls: ready ? 0.015 : null,
                health: { bodyReady: ready },
                issues: ready ? [] : ['body-not-ready'],
            })
    }
})

test('inline SVG measurement leaves the page intact and checks later diagrams', async ({
    page,
}) => {
    const { readHealth } = observeArticleLoad(page)
    const requests: string[] = []
    page.on('request', (request) => {
        if (/^https?:/.test(request.url()))
            requests.push(request.resourceType())
    })
    await page.setContent(`<style>body { min-height: 300vh }</style>
        <main><article class="mdx-wrapper">
            <svg width="100" height="100"><rect width="80" height="80" fill="none"/></svg>
            <svg width="100" height="100" viewBox="0 0 10 10">
                <defs><circle id="mark" cx="5" cy="5" r="2"/></defs>
                <use href="#mark"/>
            </svg>
        </article></main>`)
    await page.evaluate(() => window.scrollTo(0, 400))
    const snapshot = () =>
        page.evaluate(() => ({
            html: document.body.innerHTML,
            top: window.scrollY,
            animations: document.getAnimations().length,
            height: document.querySelector('article')?.getBoundingClientRect()
                .height,
        }))
    const before = await snapshot()
    expect(before.top).toBe(400)
    expect(await readHealth()).toMatchObject({ bodyReady: true, issues: [] })
    expect(await snapshot()).toEqual(before)
    await page
        .locator('article svg')
        .last()
        .evaluate((el) => el.remove())
    expect((await readHealth()).issues).toEqual(['body-not-ready'])
    expect(requests).toEqual([])
})

test('measurement cutoff cannot certify a body that arrives in a later microtask', async ({
    page,
}) => {
    await page.goto('about:blank')
    await page.setContent(`<main><article class="mdx-wrapper">
        <p data-offline-loading>Loading</p>
    </article></main>`)
    await page.evaluate(() => {
        Object.assign(window, {
            __articleMetrics() {
                queueMicrotask(() => {
                    document.querySelector('article')!.textContent = 'Ready'
                })
                return { cls: 0, lcp: null }
            },
        })
    })
    const { finishMeasurement, readNetwork } = observeArticleLoad(page)
    const first = await finishMeasurement()
    expect(first.articleText.trim()).toBe('Loading')
    await expect(page.locator('article')).toHaveText('Ready')
    expect(
        assessMeasurement({ ...first, status: 200, errors: [] }, readNetwork())
    ).toMatchObject({ valid: false, issues: ['body-not-ready'], cls: null })
    const next = await finishMeasurement()
    expect(next.articleText).toBe('Ready')
    expect(
        assessMeasurement({ ...next, status: 200, errors: [] }, readNetwork())
    ).toMatchObject({ valid: true, issues: [], cls: 0 })
})

test('inline SVG added or changed after the measurement cutoff cannot validate the old sample', async ({
    page,
}) => {
    await page.goto('about:blank')
    const { finishMeasurement } = observeArticleLoad(page)
    for (const replace of [false, true]) {
        await page.setContent(`<main><article class="mdx-wrapper">
            <svg width="100" height="100"><rect width="60" height="60" fill="${replace ? 'red' : 'none'}"/></svg>
        </article></main>`)
        await page.evaluate((swap) => {
            let first = true
            Object.assign(window, {
                __articleMetrics() {
                    if (first) {
                        first = false
                        queueMicrotask(() => {
                            const svg = document.querySelector('svg')!
                            if (swap) {
                                svg.replaceWith(svg.cloneNode(true))
                                return
                            }
                            document
                                .querySelector('rect')!
                                .setAttribute('fill', 'red')
                        })
                    }
                    return { cls: 0, lcp: null }
                },
            })
        }, replace)
        expect((await finishMeasurement()).health.issues).toEqual([
            'body-not-ready',
        ])
        expect((await finishMeasurement()).health.issues).toEqual([])
    }
})

test('inline SVG validation cannot extend the CLS and LCP snapshot', async ({
    page,
}) => {
    await page.goto('about:blank')
    await page.setContent(`<main><article class="mdx-wrapper">
        <svg width="100" height="100"><rect width="80" height="80"/></svg>
    </article></main>`)
    type Metrics = { cls: number; lcp: { ms: number } }
    type ObservedWindow = typeof window & { __articleMetrics: () => Metrics }
    await page.evaluate(() => {
        const perf = { cls: 0.015, lcp: { ms: 100 } }
        Object.assign(window, { __articleMetrics: () => perf })
    })
    let validationStarted = 0
    const { finishMeasurement, readNetwork } = observeArticleLoad(
        page,
        async (target) => {
            validationStarted = await target.evaluate(() => {
                const perf = (window as ObservedWindow).__articleMetrics()
                document.body.style.paddingTop = '50px'
                perf.cls = 0.25
                perf.lcp.ms = 600
                return performance.now()
            })
            return hasPaintedSvg(target)
        }
    )
    const sample = await finishMeasurement()
    const late = await page.evaluate(() =>
        (window as ObservedWindow).__articleMetrics()
    )
    expect(late).toMatchObject({ cls: 0.25, lcp: { ms: 600 } })
    expect(sample.observedUntilMs).toBeLessThanOrEqual(validationStarted)
    expect(sample).toMatchObject({ cls: 0.015, lcp: { ms: 100 } })
    expect(
        assessMeasurement({ ...sample, errors: [], status: 200 }, readNetwork())
    ).toMatchObject({
        valid: true,
        cls: 0.015,
        issues: [],
    })
})

test('inline SVG snapshot drains real PerformanceObserver entries before validation', async ({
    page,
}) => {
    await page.addInitScript(installArticleObservers)
    await page.route('https://example.test/metrics', (route) =>
        route.fulfill({
            contentType: 'text/html',
            body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
                <body style="margin:0"><header>First paint</header>
                <main><article class="mdx-wrapper">
                    <svg width="100" height="100"><rect width="80" height="80"/></svg>
                </article></main></body>`,
        })
    )
    await page.goto('https://example.test/metrics')
    type Metrics = { cls: number; lcp: { ms: number; size: number } | null }
    type ObservedWindow = typeof window & { __articleMetrics: () => Metrics }
    const read = () =>
        page.evaluate(() => (window as ObservedWindow).__articleMetrics())
    await expect.poll(async () => (await read()).lcp?.size).toBeGreaterThan(0)
    // Initial mobile viewport changes can mark the first shifts as recent input.
    await expect
        .poll(() =>
            page.evaluate(() => {
                const { cls } = (window as ObservedWindow).__articleMetrics()
                if (!cls) {
                    const style = document.body.style
                    style.paddingTop =
                        style.paddingTop === '24px' ? '48px' : '24px'
                }
                return cls
            })
        )
        .toBeGreaterThan(0)
    const early = await read()

    // Buffered entries are queued immediately. No delivery callback can run in this task.
    await page.addScriptTag({
        content: `(${installArticleObservers.toString()})(); window.queued = window.__articleMetrics()`,
    })
    expect(
        await page.evaluate(
            () => (window as typeof window & { queued: Metrics }).queued
        )
    ).toEqual(early)
    const { finishMeasurement, readNetwork } = observeArticleLoad(
        page,
        async (target) => {
            await target.evaluate(() => {
                document.body.style.paddingTop = '100px'
                const banner = document.createElement('div')
                banner.style.fontSize = '44px'
                banner.textContent = 'Larger late paint'
                document.body.prepend(banner)
            })
            await expect
                .poll(async () => (await read()).cls)
                .toBeGreaterThan(early.cls)
            await expect
                .poll(async () => (await read()).lcp?.size)
                .toBeGreaterThan(early.lcp?.size ?? 0)
            return hasPaintedSvg(target)
        }
    )
    const sample = await finishMeasurement()
    const late = await read()
    expect(late.cls).toBeGreaterThan(early.cls)
    expect(late.lcp?.ms).toBeGreaterThan(sample.observedUntilMs)
    expect(sample).toMatchObject(early)
    expect(
        assessMeasurement({ ...sample, errors: [], status: 200 }, readNetwork())
    ).toMatchObject({ valid: true, issues: [], cls: early.cls })
})

test('inline SVG keeps document references and use inheritance apart from placement', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    const definitions = `<svg width="0" height="0" style="display:none">
        <defs>
            <rect id="tile" width="60" height="60"/>
            <g id="group"><use href="#tile"/></g>
            <linearGradient id="hidden-paint"><stop stop-color="red"/></linearGradient>
            <clipPath id="hidden-clip"/>
        </defs>
    </svg>
    <svg width="0" height="0" style="position:absolute">
        <defs>
            <linearGradient id="paint"><stop stop-color="red"/></linearGradient>
            <clipPath id="empty"/>
        </defs>
    </svg>`
    const tile = '<rect width="60" height="60"/>'
    const local = '<defs><rect id="local" width="60" height="60"/></defs>'
    const cases = [
        ['sibling', '<use href="#tile"/>', '', true],
        ['transitive sibling', '<use href="#group"/>', '', true],
        [
            'sibling paint',
            '<rect width="60" height="60" fill="url(#paint)"/>',
            '',
            true,
        ],
        ['sibling clip', `<g clip-path="url(#empty)">${tile}</g>`, '', false],
        [
            'display none paint',
            '<rect width="60" height="60" fill="url(#hidden-paint)"/>',
            '',
            false,
        ],
        [
            'display none clip',
            `<g clip-path="url(#hidden-clip)">${tile}</g>`,
            '',
            true,
        ],
        ['missing', '<use href="#unknown"/>', '', false],
        [
            'instance none',
            local + '<use href="#local" fill="none"/>',
            '',
            false,
        ],
        ['instance red', local + '<use href="#local" fill="red"/>', '', true],
        ['nested inheritance', '<use href="#group" fill="none"/>', '', false],
        [
            'class matches parent paint',
            '<style>.solid { fill: black }</style><defs><rect id="solid" class="solid" width="60" height="60"/></defs><use href="#solid" fill="none"/>',
            '',
            true,
        ],
        [
            'nested class overrides instance stroke',
            '<style>@media (min-width: 1px) { .outline { stroke: none } }</style><defs><rect id="outline" class="outline" width="60" height="60" fill="none"/></defs><use href="#outline" stroke="red"/>',
            '',
            false,
        ],
        [
            'inactive class still inherits instance paint',
            '<style>@media print { #local { fill: black } }</style>' +
                local +
                '<use href="#local" fill="none"/>',
            '',
            false,
        ],
        [
            'specified paint',
            '<defs><rect id="solid" width="60" height="60" fill="black"/></defs><use href="#solid" fill="none"/>',
            '',
            true,
        ],
        ['scale', `<g style="scale:0">${tile}</g>`, '', false],
        ['translate', `<g style="translate:200px">${tile}</g>`, '', false],
        ['rotate', `<g style="rotate:180deg">${tile}</g>`, '', false],
        ['page placement', tile, 'transform:translateX(200px)', true],
        ['individual placement', tile, 'translate:200px', true],
        ['collapsed root', tile, 'scale:0', false],
        ['background only', '', 'background:red;border:2px solid black', false],
        ['same as background', tile, 'background:black', false],
    ] as const
    for (const [label, content, style, ready] of cases) {
        await page.setContent(`${definitions}<main><article class="mdx-wrapper">
            <svg style="${style}" width="100" height="100">${content}</svg>
        </article></main>`)
        const health = await readHealth()
        expect
            .soft(
                assessMeasurement(
                    { status: 200, errors: [], health, cls: 0.015 },
                    readNetwork()
                ),
                label
            )
            .toMatchObject({
                valid: ready,
                cls: ready ? 0.015 : null,
                health: { bodyReady: ready },
                issues: ready ? [] : ['body-not-ready'],
            })
    }
})

test('inline SVG follows Chromium cascade, scope, containers and namespaces', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    const cases = [
        [
            'container active',
            '@container (min-width: 100px) { .solid { fill: black } }',
            true,
        ],
        [
            'container inactive',
            '@container (min-width: 500px) { .solid { fill: black } }',
            false,
        ],
        ['in scope', '@scope (.solid) { :scope { fill: black } }', true],
        ['out of scope', '@scope (.absent) { .solid { fill: black } }', false],
        [
            'inherit wins',
            '.solid { fill: red } .solid { fill: inherit }',
            false,
        ],
        [
            'important wins',
            '.solid { fill: red !important } #tile { fill: inherit }',
            true,
        ],
        [
            'namespace',
            '@namespace s url("http://www.w3.org/2000/svg"); s|rect { fill: red }',
            true,
        ],
    ] as const
    for (const [label, css, visible] of cases) {
        await page.setContent(`<main style="container-type:inline-size;width:300px">
          <article class="mdx-wrapper">
            <svg width="100" height="100"><style>${css}</style>
              <defs><rect id="tile" class="solid" width="60" height="60"/></defs>
              <use href="#tile" fill="none"/>
            </svg>
          </article></main>`)
        const health = await readHealth()
        expect
            .soft(
                assessMeasurement(
                    { status: 200, errors: [], health, cls: 0.015 },
                    readNetwork()
                ),
                label
            )
            .toMatchObject({
                valid: visible,
                cls: visible ? 0.015 : null,
                health: { bodyReady: visible },
                issues: visible ? [] : ['body-not-ready'],
            })
    }
})

test('inline SVG survives important filter and clip overrides without counting blank paint', async ({
    page,
}) => {
    const { readHealth } = observeArticleLoad(page)
    for (const fill of ['red', 'none']) {
        await page.setContent(`<main><article class="mdx-wrapper">
            <svg width="100" height="100">
                <rect width="60" height="60" fill="${fill}"
                    style="filter:none!important;clip-path:none!important;opacity:1!important"/>
            </svg>
        </article></main>`)
        const before = await page.locator('article').innerHTML()
        expect.soft(await readHealth(), fill).toMatchObject({
            bodyReady: fill === 'red',
            issues: fill === 'red' ? [] : ['body-not-ready'],
        })
        expect(await page.locator('article').innerHTML()).toBe(before)
        expect(await page.evaluate(() => document.getAnimations().length)).toBe(
            0
        )
    }
})

test('inline SVG masks important opacity and preserves the original styles', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    for (const [style, fill, visible] of [
        ['', 'red', true],
        ['opacity:1!important;transition:opacity 4s 1s', 'red', true],
        ['opacity:1!important', 'none', false],
        ['opacity:0!important', 'red', false],
    ] as const) {
        await page.setContent(`<style>rect { opacity: 1 !important }</style>
            <main><article class="mdx-wrapper"><svg width="100" height="100">
                <rect style="${style}" width="60" height="60" fill="${fill}"/>
            </svg></article></main>`)
        const before = await page.locator('article').innerHTML()
        const health = await readHealth()
        expect
            .soft(
                assessMeasurement(
                    { status: 200, errors: [], cls: 0, health },
                    readNetwork()
                ),
                style
            )
            .toMatchObject({
                valid: visible,
                cls: visible ? 0 : null,
                issues: visible ? [] : ['body-not-ready'],
            })
        expect(await page.locator('article').innerHTML()).toBe(before)
        expect(await page.evaluate(() => document.getAnimations().length)).toBe(
            0
        )
    }
})

test('inline SVG compares continuous CSS, Web Animations and SMIL without changing playback', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    for (const kind of ['css', 'web', 'smil', 'paused', 'blank']) {
        await page.setContent(`<style>
            @keyframes drift { to { transform: translateX(65px) } }
            .css { animation: drift 1s linear infinite alternate }
        </style><main><article class="mdx-wrapper"><svg width="100" height="100">
            <rect class="${kind}" width="20" height="40" fill="${kind === 'blank' ? 'none' : 'red'}">
                ${kind === 'smil' || kind === 'paused' ? '<animate attributeName="x" from="0" to="65" dur="2s" repeatCount="indefinite"/>' : ''}
            </rect>
        </svg></article></main>`)
        await page.evaluate(async (kind) => {
            const svg = document.querySelector('svg')!
            if (kind === 'web' || kind === 'paused' || kind === 'blank') {
                const motion = svg
                    .querySelector('rect')!
                    .animate(
                        [
                            { transform: 'translateX(0)' },
                            { transform: 'translateX(65px)' },
                        ],
                        {
                            duration: 1000,
                            iterations: Infinity,
                            direction: 'alternate',
                        }
                    )
                if (kind === 'paused') {
                    motion.pause()
                    svg.pauseAnimations()
                }
            }
            await Promise.all(
                svg
                    .getAnimations({ subtree: true })
                    .map((animation) => animation.ready)
            )
        }, kind)
        const state = () =>
            page.evaluate(() => {
                const svg = document.querySelector('svg')!
                return {
                    smilPaused: svg.animationsPaused(),
                    states: svg
                        .getAnimations({ subtree: true })
                        .map((a) => a.playState),
                }
            })
        const before = await state()
        expect(before.smilPaused).toBe(kind === 'paused')
        if (kind !== 'smil')
            expect(before.states).toEqual([
                kind === 'paused' ? 'paused' : 'running',
            ])
        const health = await readHealth()
        expect
            .soft(
                assessMeasurement(
                    { status: 200, errors: [], cls: 0.015, health },
                    readNetwork()
                ),
                kind
            )
            .toMatchObject({
                valid: kind !== 'blank',
                cls: kind === 'blank' ? null : 0.015,
                issues: kind === 'blank' ? ['body-not-ready'] : [],
            })
        expect(await state()).toEqual(before)
    }
})

test('inline SVG rechecks a changed frame once and rejects lasting instability', async ({
    page,
}) => {
    const { readHealth } = observeArticleLoad(page)
    for (const stable of [true, false]) {
        await page.setContent(
            '<main><article class="mdx-wrapper"><svg width="100" height="100"><rect width="20" height="40"/></svg></article></main>'
        )
        await page.evaluate((settles) => {
            const rect = document.querySelector('rect')!
            let changes = 0
            const animate = rect.animate.bind(rect)
            rect.animate = (...args) => {
                changes++
                rect.dataset.comparisons = String(changes)
                if (!settles || changes === 1)
                    rect.setAttribute('width', String(20 + 10 * changes))
                return animate(...args)
            }
        }, stable)
        expect(await readHealth()).toMatchObject({
            bodyReady: stable,
            issues: stable ? [] : ['body-not-ready'],
        })
        await expect(page.locator('rect')).toHaveAttribute(
            'data-comparisons',
            '2'
        )
    }
})

test('inline SVG restores masked siblings and playback on a failed comparison', async ({
    page,
}) => {
    await page.setContent(`<main><article class="mdx-wrapper"><svg width="100" height="100">
        <rect width="30" height="30" style="opacity:1!important"/>
        <circle cx="60" cy="60" r="10"/>
    </svg></article></main>`)
    await page.evaluate(async () => {
        const motion = document
            .querySelector('rect')!
            .animate(
                [
                    { transform: 'translateX(0)' },
                    { transform: 'translateX(10px)' },
                ],
                { duration: 1000, iterations: Infinity }
            )
        await motion.ready
        document.querySelector('circle')!.animate = () => {
            throw new Error('synthetic mask failure')
        }
    })
    const before = await page.locator('article').innerHTML()
    await expect(hasPaintedSvg(page)).rejects.toThrow('synthetic mask failure')
    expect(await page.locator('article').innerHTML()).toBe(before)
    expect(
        await page.evaluate(() => ({
            paused: document.querySelector('svg')!.animationsPaused(),
            playback: document
                .getAnimations()
                .map((animation) => animation.playState),
        }))
    ).toEqual({ paused: false, playback: ['running'] })
})

test('inline SVG never toggles style selectors or cancels an active opacity transition', async ({
    page,
}) => {
    const { readHealth } = observeArticleLoad(page)
    await page.setContent(`<style>svg:has(rect[style]) { background: red }</style>
        <main><article class="mdx-wrapper"><svg width="100" height="100">
          <rect width="80" height="80" fill="none"/>
        </svg></article></main>`)
    expect((await readHealth()).issues).toEqual(['body-not-ready'])
    await page.setContent(`<style>
        rect { opacity: .25; transition: opacity 20s linear }
        rect.active { opacity: 1 }
        </style><main><article class="mdx-wrapper"><svg width="100" height="100">
          <rect width="80" height="80"/>
        </svg></article></main>`)
    const fade = await page.evaluateHandle(async () => {
        const rect = document.querySelector('rect')!
        void getComputedStyle(rect).opacity
        rect.classList.add('active')
        const animation = rect.getAnimations()[0]
        if (!(animation instanceof CSSTransition))
            throw new Error('Missing transition')
        return animation.ready
    })
    try {
        expect(await fade.evaluate((a) => a.playState)).toBe('running')
        expect((await readHealth()).issues).toEqual([])
        expect(await fade.evaluate((a) => a.playState)).toBe('running')
        expect(
            await page
                .locator('rect')
                .evaluate((el) => el.hasAttribute('style'))
        ).toBe(false)
    } finally {
        await fade.dispose()
    }
})

test('image-only articles require a loaded, visible image inside the ready body', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    const measure = async () =>
        assessMeasurement(
            { status: 200, errors: [], health: await readHealth(), cls: 0.015 },
            readNetwork()
        )
    const notReady = {
        valid: false,
        cls: null,
        health: { bodyReady: false, toc: 'absent' },
        issues: ['body-not-ready'],
    }
    const url = 'https://example.test/diagram.svg'
    const remote = normalizeRemoteArticleHtml(
        `<img src="${url}" alt="Diagram" width="180" height="100">`
    )
    let release!: () => void
    const pending = new Promise<void>((resolve) => {
        release = resolve
    })
    await page.route(url, async (route) => {
        await pending
        await route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="100"><rect width="180" height="100"/></svg>',
        })
    })
    const image = page.locator('article img')
    try {
        await page.setContent(
            `<div class="article-content-grid" data-toc-count="0">
                <main><h1>Title</h1><article class="mdx-wrapper">${remote.content}</article></main>
            </div>`,
            { waitUntil: 'domcontentloaded' }
        )
        await expect(image).toBeVisible()
        await expect(image).toHaveJSProperty('complete', false)
        expect(await measure()).toMatchObject(notReady)
    } finally {
        release()
    }
    await image.evaluate((el: HTMLImageElement) => el.decode())
    expect(await measure()).toMatchObject({
        valid: true,
        cls: 0.015,
        health: { bodyReady: true, toc: 'absent' },
        issues: [],
    })

    for (const style of [
        'display:none',
        'visibility:hidden',
        'opacity:0',
        'width:0',
    ]) {
        await image.evaluate((el, css) => el.setAttribute('style', css), style)
        expect(await measure()).toMatchObject(notReady)
    }
    await image.evaluate((el) => el.removeAttribute('style'))
    await page.locator('article').evaluate((el) => {
        el.insertAdjacentHTML('beforeend', '<span data-offline-loading></span>')
    })
    expect(await measure()).toMatchObject(notReady)
    await page.locator('[data-offline-loading]').evaluate((el) => el.remove())
    await image.evaluate((el: HTMLImageElement) => {
        el.src = 'data:image/png,invalid'
    })
    await expect(image).toHaveJSProperty('complete', true)
    await expect(image).toHaveJSProperty('naturalWidth', 0)
    expect(await measure()).toMatchObject(notReady)
})

test('a late app script failure invalidates an otherwise healthy sample', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    await page.setContent(
        '<main><article class="mdx-wrapper">Body</article></main>'
    )
    const health = await readHealth()
    expect(health.issues).toEqual([])
    const url = 'https://example.test/_next/static/late.js'
    await page.route(url, (route) => route.abort('failed'))
    await expect(page.addScriptTag({ url })).rejects.toThrow()
    expect(readNetwork().failures).toContainEqual({
        resource: 'app-script',
        reason: 'net::ERR_FAILED',
    })
    const result = assessMeasurement(
        { status: 200, errors: [], health, cls: 0 },
        readNetwork()
    )
    expect(result).toMatchObject({
        valid: false,
        cls: null,
        issues: ['resource-failure'],
        health: {
            failures: readNetwork().failures,
            issues: ['resource-failure'],
        },
    })
})

test('TOC tracks headings streamed after its effect and font readiness', async ({
    page,
}) => {
    const bundle = await build({
        entryPoints: [
            fileURLToPath(
                new URL('./fixtures/toc-stream-lab.tsx', import.meta.url)
            ),
        ],
        bundle: true,
        write: false,
        jsx: 'automatic',
    })
    await page.setContent('<div id="lab"></div>')
    await page.addScriptTag({ content: bundle.outputFiles[0]!.text })
    const current = page.locator('output')
    await expect(page.locator('[data-offline-loading]')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect(current).toHaveText('pending')
    const trigger = page.getByRole('button', { name: 'Release' })
    await expect(trigger).toHaveAttribute('data-ready', 'true')
    await trigger.click()
    await expect(page.locator('#first')).toBeVisible()
    await expect(current).toHaveText('#first')
    await page.locator('#second').evaluate((node) => node.scrollIntoView())
    await expect(current).toHaveText('#second')
})
const path = '/ko/docs/web/javascript-event-loop-runtime'

for (const fault of [
    'http',
    'network',
    'invalid-bytes',
    'script',
    'both',
] as const) {
    test(`article remains readable; classify ${fault} independently`, async ({
        page,
    }) => {
        const { readHealth, readNetwork } = observeArticleLoad(page)
        const scriptFailure = fault === 'script' || fault === 'both'
        if (scriptFailure) {
            await page.route('**/_next/**/*.js*', (route) =>
                route.abort('failed')
            )
        }
        if (fault !== 'script') {
            await page.route('**/*NotoSansKRVariable*.woff2*', (route) => {
                if (fault === 'http')
                    return route.fulfill({ status: 503, body: '' })
                if (fault === 'invalid-bytes')
                    return route.fulfill({
                        status: 200,
                        contentType: 'font/woff2',
                        body: 'not-a-font',
                    })
                return route.abort('failed')
            })
        }

        const response = await page.goto(path)
        expect(response?.status()).toBe(200)
        await expect(
            page.locator('article.mdx-wrapper > p').first()
        ).toBeVisible()
        await page.evaluate(() => document.fonts.ready)
        const desiredFont = fault === 'script' ? 'loaded' : 'error'
        await expect
            .poll(async () => (await readHealth()).font)
            .toBe(desiredFont)
        if (!scriptFailure)
            await expect
                .poll(async () => (await readHealth()).toc)
                .toBe('active')
        const health = await readHealth()
        expect(health.bodyReady).toBe(true)
        const grid = page.locator('.article-content-grid')
        const expectedCount = await page
            .getByTestId('article-mobile-toc')
            .locator('nav a[data-toc-depth]')
            .count()
        expect(expectedCount).toBeGreaterThan(0)
        await expect(grid).toHaveAttribute(
            'data-toc-count',
            String(expectedCount)
        )
        expect(health.toc).toBe(scriptFailure ? 'inactive' : 'active')
        expect(health.failures.some((f) => f.resource === 'app-script')).toBe(
            scriptFailure
        )
        expect(health.issues.includes('korean-font-error')).toBe(
            fault !== 'script'
        )
        expect(health.koreanFontRequests).toBeGreaterThan(0)
        if (fault === 'http') {
            expect(health.koreanFontResponses).toContain(503)
            expect(health.failures).toContainEqual({
                resource: 'korean-font',
                reason: 'http-503',
            })
        }
        if (fault === 'network' || fault === 'both') {
            expect(health.failures).toContainEqual({
                resource: 'korean-font',
                reason: 'net::ERR_FAILED',
            })
        }
        if (fault === 'invalid-bytes' || fault === 'script') {
            expect(health.koreanFontResponses).toContain(200)
            expect(health.koreanFontFinished).toBeGreaterThan(0)
        }
        expect(
            assessMeasurement(
                { status: 200, errors: [], health, cls: 0 },
                readNetwork()
            ).cls
        ).toBeNull()

        const panel = page
            .getByTestId('article-mobile-toc')
            .or(page.locator('.article-content-grid > aside'))
            .filter({ visible: true })
        await expect(panel).toHaveCount(1)
        const details = panel.locator('details')
        if ((await details.getAttribute('open')) === null)
            await details.locator('summary').click()
        const link = panel.locator('nav a').nth(1)
        const href = await link.getAttribute('href')
        expect(href).toMatch(/^#.+/)
        await link.click()
        await expect
            .poll(() => new URL(page.url()).hash)
            .toBe(new URL(href!, page.url()).hash)
        if (!scriptFailure)
            await expect(link).toHaveAttribute('aria-current', 'location')
        if (fault === 'network') {
            await page.close()
            expect(readNetwork().failures).toEqual(health.failures)
            expect(readNetwork().koreanFontResponses).toEqual([])
        }
    })
}
