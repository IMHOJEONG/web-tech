import { expect, test } from '@playwright/test'

import { observeArticleLoad } from '../scripts/article-load-health'

const path = '/ko/docs/web/javascript-event-loop-runtime'

function requestGate() {
    let release!: () => void
    const pending = new Promise<void>((resolve) => {
        release = resolve
    })
    return { pending, release }
}

test('activating the first section does not push the mobile article down', async ({
    page,
}) => {
    test.skip((page.viewportSize()?.width ?? 0) >= 1024, 'Collapsed TOC only')
    const scripts = requestGate()
    await page.route('**/_next/**/*.js*', async (route) => {
        await scripts.pending
        await route.continue()
    })
    const toc = page.getByTestId('article-mobile-toc')
    const summary = toc.locator('summary')
    const current = toc.locator('a[aria-current="location"]')
    const article = page.locator('article.mdx-wrapper')
    const geometry = async () => ({
        height: await summary.evaluate(
            (el) => el.getBoundingClientRect().height
        ),
        top: await article.evaluate((el) => el.getBoundingClientRect().top),
    })
    const before = await (async () => {
        try {
            await page.goto(path, { waitUntil: 'commit' })
            await expect(summary).toBeVisible()
            await expect(article).toBeVisible()
            await page.evaluate(() => document.fonts.ready)
            await expect(current).toHaveCount(0)
            return await geometry()
        } finally {
            scripts.release()
        }
    })()
    await expect(current).toHaveCount(1)
    await expect(summary).toContainText('이벤트 루프를 보는 이유')
    await expect(toc.locator('details')).not.toHaveAttribute('open')
    expect(await geometry()).toEqual(before)
})

test('a late Korean font does not reflow visible article paragraphs', async ({
    page,
}) => {
    const { readHealth } = observeArticleLoad(page)
    const font = requestGate()
    let requested = false
    await page.route('**/*NotoSansKRVariable*.woff2*', async (route) => {
        requested = true
        await font.pending
        await route.continue()
    })
    const paragraph = page.locator('article.mdx-wrapper > p').first()
    const lines = () =>
        paragraph.evaluate((el) => {
            const range = document.createRange()
            range.selectNodeContents(el)
            return Array.from(range.getClientRects(), (r) => [
                r.width,
                r.height,
            ])
        })
    try {
        await page.goto(path, { waitUntil: 'domcontentloaded' })
        await expect(paragraph).toBeVisible()
        await expect.poll(() => requested).toBe(true)
        await expect
            .poll(() =>
                page.evaluate(
                    () =>
                        performance.getEntriesByName('first-contentful-paint')
                            .length
                )
            )
            .toBeGreaterThan(0)
        await expect.poll(async () => (await readHealth()).toc).toBe('active')
        expect((await readHealth()).font).toBe('loading')
        const before = await lines()
        expect(before.length).toBeGreaterThan(0)
        const response = page.waitForResponse(/NotoSansKRVariable.*\.woff2/)
        font.release()
        expect((await response).ok()).toBe(true)
        await page.evaluate(() => document.fonts.ready)
        const health = await readHealth()
        expect(health.font).toBe('loaded')
        expect(health.issues).toEqual([])
        expect(await lines()).toEqual(before)
    } finally {
        font.release()
    }
})
