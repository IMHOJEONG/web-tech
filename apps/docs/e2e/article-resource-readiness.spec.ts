import { expect, test } from '@playwright/test'
import {
    observeArticleLoad,
    assessMeasurement,
} from '../scripts/article-load-health'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { normalizeRemoteArticleHtml } from '../widgets/article-detail/model/normalize-remote-article-html'
import { filterTocItems } from '../widgets/article-toc/model/toc-items'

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

test('legacy TOC detection ignores empty headings without hiding a later target', async ({
    page,
}) => {
    const { readHealth, readNetwork } = observeArticleLoad(page)
    const empty = '<h2 id="empty"></h2><h3 id="blank"><span>&nbsp; </span></h3>'
    const measure = async (headings: string, expected: number) => {
        const remote = normalizeRemoteArticleHtml(headings + '<p>Body</p>')
        expect(filterTocItems(remote.toc)).toHaveLength(expected)
        await page.setContent(`<div class="article-content-grid">
            <main><article class="mdx-wrapper">${remote.content}</article></main>
        </div>`)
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
