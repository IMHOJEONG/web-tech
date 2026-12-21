import { expect, test, type Page } from '@playwright/test'

const article = '/docs/web/javascript-event-loop-runtime'

async function openNavigation(page: Page) {
    const trigger = page.getByTestId('mobile-nav-drawer-trigger')
    if ((page.viewportSize()?.width ?? 0) < 640) {
        await trigger.click()
        const drawer = page.getByRole('dialog')
        await expect(drawer).toBeVisible()
        return drawer
    }
    return page.getByRole('banner')
}

for (const locale of ['ko', 'en'] as const) {
    const ko = locale === 'ko'
    const name = (count: number) =>
        ko ? `저장한 글 ${count}개` : `Saved articles: ${count}`
    test(`${locale}: keyboard access from the index, offline reading and deletion`, async ({
        page,
        context,
    }) => {
        await page.goto(`/${locale}/docs`)
        const initial = await openNavigation(page)
        await expect(
            initial.getByRole('link', { name: name(0), exact: true })
        ).toBeVisible()
        expect(
            await page.evaluate(async () => ({
                registered: Boolean(
                    await navigator.serviceWorker.getRegistration('/')
                ),
                created: await caches.has('heap-forge-offline-articles-v1'),
            }))
        ).toEqual({ registered: false, created: false })

        await page.goto(`/${locale}${article}`)
        await page
            .getByRole('button', {
                name: ko ? '오프라인 저장' : 'Save offline',
                exact: true,
            })
            .click()
        await expect(
            page.getByRole('button', {
                name: ko ? '저장본 업데이트' : 'Update saved copy',
                exact: true,
            })
        ).toBeEnabled()
        const saved = await openNavigation(page)
        await expect(
            saved.getByRole('link', { name: name(1), exact: true })
        ).toBeVisible()

        await page.goto(`/${locale}/docs`)
        const nav = await openNavigation(page)
        const link = nav.getByRole('link', { name: name(1), exact: true })
        await expect(link).toHaveAttribute(
            'href',
            `/offline.html?lang=${locale}`
        )
        await context.setOffline(true)
        await link.focus()
        await link.press('Enter')
        await expect(page.locator('#status')).toHaveText(
            ko ? '최대 10개 중 1개 저장됨' : '1 of 10 saved'
        )
        await expect(page.locator('#articles li')).toHaveCount(1)
        await expect(page.locator('.update-reminder')).toHaveCount(0)
        await page.locator('#articles a').click()
        await expect(page.locator('main h2').first()).toBeVisible()

        // Age only the browser clock, never edit the saved article or its metadata.
        await page.clock.setFixedTime(new Date(Date.now() + 31 * 86400000))
        await page.locator('header a[href^="/offline.html"]').click()
        await expect(page.locator('.update-reminder')).toContainText(
            ko ? '저장본 업데이트' : 'Update saved copy'
        )
        await page.locator('#articles button').click()
        await expect(page.locator('#articles li')).toHaveCount(0)
        await expect(page.locator('#status')).toBeFocused()
        // Network interception and navigator.onLine are independent across
        // Service Worker navigations. Test the live events on this document.
        await context.setOffline(false)
        await expect(page.locator('#browse')).toBeVisible()
        await context.setOffline(true)
        await expect(page.locator('#browse')).toBeHidden()
        await expect(page.locator('#connection')).toContainText(
            ko ? '오프라인' : 'Offline'
        )
        await context.setOffline(false)
        await expect(page.locator('#browse')).toBeVisible()
        await expect(page.locator('#browse')).toHaveAttribute(
            'href',
            `/${locale}/docs`
        )
        await page.locator('#browse').click()
        const empty = await openNavigation(page)
        await expect(
            empty.getByRole('link', { name: name(0), exact: true })
        ).toBeVisible()
    })
}

test('legacy library HTML still lists, opens and deletes saved articles with the current reader', async ({
    page,
    context,
}) => {
    await page.goto('/ko' + article)
    await page
        .getByRole('button', { name: '오프라인 저장', exact: true })
        .click()
    await expect(
        page.getByRole('button', { name: '저장본 업데이트', exact: true })
    ).toBeEnabled()

    // Model a worker handoff by changing only the cached shell in this context.
    await page.evaluate(async () => {
        const shell = (await caches.keys()).find((key) =>
            key.startsWith('heap-forge-offline-shell-')
        )
        if (!shell) throw new Error('Missing offline shell cache')
        const cache = await caches.open(shell)
        const html = await cache.match('/offline.html')
        if (!html) throw new Error('Missing offline shell HTML')
        const doc = new DOMParser().parseFromString(
            await html.text(),
            'text/html'
        )
        doc.getElementById('browse')!.remove()
        doc.getElementById('status')!.removeAttribute('tabindex')
        await cache.put(
            '/offline.html',
            new Response('<!doctype html>' + doc.documentElement.outerHTML, {
                headers: { 'Content-Type': 'text/html; charset=utf-8' },
            })
        )
    })
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await context.setOffline(true)
    await page.goto('/offline.html?lang=ko')
    await expect(page.locator('#browse')).toHaveCount(0)
    await expect(page.locator('#articles li')).toHaveCount(1)
    await page.locator('#articles a').click()
    await expect(page.locator('main h2').first()).toBeVisible()
    await page.locator('header a[href^="/offline.html"]').click()
    await page.locator('#articles button').click()
    await expect(page.locator('#status')).toContainText('저장한 글이 없습니다')
    await expect(page.locator('#status')).toBeFocused()
    await context.setOffline(false)
    await context.setOffline(true)
    await expect(page.locator('#connection')).toContainText('오프라인')
    expect(errors).toEqual([])
})

test('reading preferences are captured only at explicit save, without reader scripts', async ({
    page,
    context,
}) => {
    await page.goto('/ko' + article)
    const save = page.getByRole('button', {
        name: '오프라인 저장',
        exact: true,
    })
    await expect(save).toBeEnabled()
    await page.evaluate(() => {
        localStorage.setItem(
            'heap-forge:reading-preferences',
            JSON.stringify({
                fontSize: '150',
                lineSpacing: 'wide',
                wrapCode: true,
            })
        )
        const pre = document.createElement('pre')
        pre.textContent = 'long-example-'.repeat(50)
        document.querySelector('[data-offline-content]')!.append(pre)
    })
    await save.click()
    await expect(
        page.getByRole('button', { name: '저장본 업데이트', exact: true })
    ).toBeEnabled()
    await page.evaluate(() =>
        localStorage.removeItem('heap-forge:reading-preferences')
    )
    await context.setOffline(true)
    const response = await page.reload()
    expect(response?.headers()['content-security-policy']).toContain(
        "script-src 'none'"
    )
    await expect(page.locator('script')).toHaveCount(0)
    const body = page.locator('main > [data-reading-font]')
    await expect(body).toHaveCSS('font-size', '25.2px')
    const ratio = await body.evaluate((el) => {
        const style = getComputedStyle(el)
        return parseFloat(style.lineHeight) / parseFloat(style.fontSize)
    })
    expect(ratio).toBeCloseTo(2.3)
    await expect(body.locator('pre').last()).toHaveCSS(
        'white-space',
        'pre-wrap'
    )
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth
        )
    ).toBe(true)
})

test('a blocked cache does not report a misleading zero', async ({ page }) => {
    await page.addInitScript(() =>
        Object.defineProperty(window, 'caches', {
            get() {
                throw new DOMException('Blocked', 'SecurityError')
            },
        })
    )
    await page.goto('/ko/docs')
    const nav = await openNavigation(page)
    await expect(
        nav.getByRole('link', { name: '저장한 글', exact: true })
    ).toHaveAttribute('href', '/offline.html?lang=ko')
})
