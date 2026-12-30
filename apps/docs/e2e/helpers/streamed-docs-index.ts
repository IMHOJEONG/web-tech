import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, type Page, type Route } from '@playwright/test'

/** Replay real HTML unchanged, holding streamed segments and Flight completion. */
export async function holdPageCompletion(
    page: Page,
    target: string,
    markers: { pending: string } & ({ ready: string } | { readyHref: string })
) {
    const readyMarker =
        'readyHref' in markers
            ? `href="${markers.readyHref}"`
            : `data-testid="${markers.ready}"`
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
        release = resolve
    })
    let prefix = ''
    let suffix = ''
    const server = createServer(async (_request, response) => {
        response.writeHead(200, {
            'content-type': 'text/html; charset=utf-8',
            'cache-control': 'no-store',
        })
        response.write(prefix)
        await gate
        response.end(suffix)
    })
    await new Promise<void>((resolve, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', resolve)
    })
    const { port } = server.address() as AddressInfo
    const match = (url: URL) => url.href === target
    const handler = async (route: Route) => {
        const response = await route.fetch()
        expect(response.status()).toBe(200)
        expect(response.headers()['content-type']).toContain('text/html')
        const html = await response.text()
        const boundary = html.indexOf('<div hidden id="S:')
        expect(boundary).toBeGreaterThan(0)
        prefix = html.slice(0, boundary)
        suffix = html.slice(boundary)
        expect(prefix).toContain(`data-page-pending="${markers.pending}"`)
        expect(prefix).not.toContain(readyMarker)
        expect(suffix).toContain(readyMarker)
        await route.continue({ url: `http://127.0.0.1:${port}/` })
    }
    await page.route(match, handler, { times: 1 })
    return {
        release,
        async dispose() {
            release()
            try {
                if (!page.isClosed()) await page.unroute(match, handler)
            } finally {
                server.closeAllConnections()
                await new Promise<void>((resolve, reject) => {
                    server.close((error) => (error ? reject(error) : resolve()))
                })
            }
        },
    }
}

export function holdDocsIndexCompletion(page: Page, target: string) {
    return holdPageCompletion(page, target, {
        pending: 'docs',
        ready: 'docs-index-results',
    })
}
