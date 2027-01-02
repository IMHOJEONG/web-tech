import { once } from 'node:events'
import { createServer, request } from 'node:http'
import { expect, test, type Page } from '@playwright/test'

const host = '127.0.0.1'
const article = '/ko/docs/category/be/node-js/node-brotli-runtime-security'

// Cut the test origin, not the shared Next server or the browser's worker network.
async function startOrigin() {
    const server = createServer((req, res) => {
        const upstream = request(
            {
                hostname: host,
                port: Number(process.env.DOCS_E2E_PORT ?? 3084),
                path: req.url,
                method: req.method,
                headers: req.headers,
            },
            (response) => {
                res.writeHead(response.statusCode ?? 502, response.headers)
                response.pipe(res)
            }
        )
        res.on('close', () => upstream.destroy())
        upstream.on('error', () => res.destroy())
        req.pipe(upstream)
    })
    server.listen(0, host)
    await once(server, 'listening')
    const address = server.address()
    if (!address || typeof address === 'string')
        throw new Error('Missing local test origin')
    return {
        url: 'http://' + host + ':' + address.port,
        async disconnect() {
            if (!server.listening) return
            const closed = once(server, 'close')
            server.close()
            server.closeAllConnections()
            await closed
        },
    }
}

async function checkKeyboard(
    page: Page,
    tab: string,
    mode: 'online' | 'saved'
) {
    const summary = page.locator('.mdx-code-disclosure > summary')
    const full = page.locator('.mdx-code-disclosure pre')
    await summary.focus()
    await page.keyboard.press('Enter')
    await expect(full).toBeVisible()
    await page.keyboard.press(tab)
    await expect(full).toBeFocused()
    await page.keyboard.press('Shift+' + tab)
    await expect(summary).toBeFocused()
    await page.keyboard.press('Space')
    await expect(full).toBeHidden()
    const preview = page.locator('.mdx-code-preview')
    if (mode === 'online') {
        await expect(preview).toBeVisible()
        await page.keyboard.press(tab)
        await expect(preview).toBeFocused()
    } else {
        await expect(preview).toBeHidden()
    }

    const frame = page.locator(
        '.mdx-code-frame:not(.mdx-code-frame--collapsible)'
    )
    const block = frame.locator('pre')
    const previous =
        mode === 'online' ? frame.locator('.mdx-code-copy-button') : summary
    await block.scrollIntoViewIfNeeded()
    if (mode === 'online') {
        const wrap = frame.getByRole('button', { name: '줄바꿈', exact: true })
        await previous.focus()
        await page.keyboard.press('Shift+' + tab)
        await expect(wrap).toBeFocused()
        await page.keyboard.press('Space')
        await expect(wrap).toHaveAttribute('aria-pressed', 'true')
        await expect(wrap).toBeFocused()
        await expect(block.locator('code')).toHaveCSS('white-space', 'pre-wrap')
        expect(
            await block.evaluate((el) => el.scrollWidth - el.clientWidth)
        ).toBeLessThanOrEqual(1)
        await page.keyboard.press('Enter')
        await expect(wrap).toHaveAttribute('aria-pressed', 'false')
        await page.keyboard.press(tab)
        await expect(previous).toBeFocused()
    } else {
        await expect(frame.locator('button')).toHaveCount(0)
    }
    await previous.focus()
    await page.keyboard.press(tab)
    await expect(block).toBeFocused()
    await expect(block).toHaveCSS('outline-style', 'solid')
    expect(await block.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(
        true
    )
    await page.keyboard.press('ArrowRight', { delay: 120 })
    await expect
        .poll(() => block.evaluate((el) => el.scrollLeft))
        .toBeGreaterThan(0)
    expect(await page.evaluate(() => window.scrollX)).toBe(0)
    await page.keyboard.press('Shift+' + tab)
    await expect(previous).toBeFocused()
}

test.use({ viewport: { width: 320, height: 800 } })

test('keyboard scroll works online and after the article origin stops', async ({
    page,
    browserName,
}) => {
    const tab =
        browserName === 'webkit' && process.platform === 'darwin'
            ? 'Alt+Tab'
            : 'Tab'
    const origin = await startOrigin()
    try {
        await page.goto(origin.url + article)
        const save = page.getByRole('button', {
            name: '오프라인 저장',
            exact: true,
        })
        await expect(save).toBeEnabled()
        await checkKeyboard(page, tab, 'online')
        await save.click()
        await expect(
            page.getByRole('button', { name: '저장본 업데이트', exact: true })
        ).toBeEnabled()
        await page.waitForFunction(() => !!navigator.serviceWorker.controller)
        await origin.disconnect()
        expect(
            await page.evaluate(() =>
                fetch('/network-check', { cache: 'no-store' }).then(
                    () => true,
                    () => false
                )
            )
        ).toBe(false)
        await page.reload()
        await expect(
            page.getByText('오프라인 저장본이며 최신 원문과 다를 수 있습니다')
        ).toBeVisible()
        await checkKeyboard(page, tab, 'saved')
        await page.goto(origin.url + '/offline.html?lang=ko')
        await expect(page.locator('#articles li')).toHaveCount(1)
        await page.locator('#articles li a').click()
        await expect(
            page.getByText('오프라인 저장본이며 최신 원문과 다를 수 있습니다')
        ).toBeVisible()
    } finally {
        await origin.disconnect()
    }
})
