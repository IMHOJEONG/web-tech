import { expect, test } from '@playwright/test'
import { expectSearchNavigation } from './helpers/search-navigation'

test.use({ javaScriptEnabled: false })

const entry = '/ko/docs?q=search-probe'
const target = '/ko/read/docs?q=search-probe'

test('a matching reading URL cannot hide a failed document', async ({
    page,
    baseURL,
}) => {
    await page.route(entry, (route) =>
        route.fulfill({
            contentType: 'text/html',
            body: `<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>`,
        })
    )
    await page.route(target, (route) =>
        route.fulfill({
            status: 503,
            contentType: 'text/html',
            body: '<h1>Unavailable</h1>',
        })
    )
    await expect(
        expectSearchNavigation(page, new URL(target, baseURL), async () => {
            await page.goto(entry)
        })
    ).rejects.toThrow('requested=true, HTTP=503, committed=true')
})

test('a different query is not the requested reading document', async ({
    page,
    baseURL,
}) => {
    const wrong = '/ko/read/docs?q=other'
    await page.route(wrong, (route) =>
        route.fulfill({ contentType: 'text/html', body: '<h1>Other</h1>' })
    )
    await expect(
        expectSearchNavigation(page, new URL(target, baseURL), async () => {
            await page.goto(wrong)
        })
    ).rejects.toThrow('requested=false, HTTP=none, committed=false')
    await expect(page).toHaveURL(wrong)
})

test('a pending reading request alone cannot satisfy the URL deadline', async ({
    page,
    baseURL,
}) => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
        release = resolve
    })
    await page.route(entry, (route) =>
        route.fulfill({
            contentType: 'text/html',
            body: `<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>`,
        })
    )
    await page.route(target, async (route) => {
        await gate
        await route.fulfill({
            contentType: 'text/html',
            body: '<h1>Ready</h1>',
        })
    })
    try {
        await expect(
            expectSearchNavigation(page, new URL(target, baseURL), async () => {
                await page.goto(entry)
            })
        ).rejects.toThrow('requested=true, HTTP=none, committed=false')
        release()
        await expect(page).toHaveURL(target)
    } finally {
        release()
        if (!page.isClosed()) await page.unrouteAll({ behavior: 'wait' })
    }
})
