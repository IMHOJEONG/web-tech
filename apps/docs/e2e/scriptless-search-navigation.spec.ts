import { once } from 'node:events'
import { createServer, type ServerResponse } from 'node:http'
import { expect, test } from '@playwright/test'
import { expectSearchNavigation } from './helpers/search-navigation'

test.use({ javaScriptEnabled: false })

const entry = '/ko/docs?q=search-probe'
const target = '/ko/read/docs?q=search-probe'

test('a compound GET commits the reading URL before its results arrive', async ({
    page,
}) => {
    const query = '?q=React&section=web&collection=react-boundaries'
    const reading = '/en/read/docs' + query
    let pending: ServerResponse | undefined
    const server = createServer((request, response) => {
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        if (request.url === '/') {
            response.end(`<form action="/en/docs" method="get">
                <input type="hidden" name="q" value="React">
                <input type="hidden" name="section" value="web">
                <button name="collection" value="react-boundaries">Collection</button>
            </form>`)
        } else if (request.url === '/en/docs' + query) {
            response.end(
                `<noscript><meta http-equiv="refresh" content="0;url=${reading.replaceAll('&', '&amp;')}"></noscript>`
            )
        } else if (request.url === reading) {
            // Commit the document without a root element for a DOM-based URL check.
            pending = response
            response.write('<!doctype html>')
        } else {
            response.writeHead(404).end()
        }
    })
    server.listen(0, '127.0.0.1')
    try {
        await once(server, 'listening')
        const address = server.address()
        if (!address || typeof address === 'string')
            throw new Error('Missing local test origin')
        const origin = 'http://127.0.0.1:' + address.port
        const destination = new URL(reading, origin)
        await page.goto(origin)
        await expectSearchNavigation(page, destination, () =>
            page.getByRole('button', { name: 'Collection' }).click()
        )
        expect(pending?.writableEnded).toBe(false)
        pending?.end('<main>Filtered results</main>')
        await expect(page.getByRole('main')).toHaveText('Filtered results')
        expect(page.url()).toBe(destination.href)
    } finally {
        server.close()
        server.closeAllConnections()
    }
})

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
