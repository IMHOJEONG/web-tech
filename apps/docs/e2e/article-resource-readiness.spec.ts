import { expect, test } from '@playwright/test'
import {
    observeArticleLoad,
    assessMeasurement,
} from '../scripts/article-load-health'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'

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
            assessMeasurement({ status: 200, errors: [], health, cls: 0 }).cls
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
