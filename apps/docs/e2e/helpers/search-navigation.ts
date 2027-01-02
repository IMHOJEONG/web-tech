import {
    expect,
    type APIRequestContext,
    type Page,
    type Request,
} from '@playwright/test'

export async function prepareReadingIndex(
    request: APIRequestContext,
    locale: string
) {
    // Compile the shared read route without requesting either search under test.
    const response = await request.get(`/${locale}/read/docs`, {
        maxRedirects: 0,
    })
    expect(response.status()).toBe(200)
    expect(await response.text()).toContain('data-testid="docs-index-results"')
}

export async function expectSearchNavigation(
    page: Page,
    target: URL,
    navigate: () => Promise<void>
) {
    // Client-side searches need not issue a document request.
    if (!target.pathname.endsWith('/read/docs')) {
        await navigate()
        await expect(page).toHaveURL(target.href)
        return
    }

    let reading: Request | undefined
    const observe = (request: Request) => {
        if (
            request.isNavigationRequest() &&
            request.url() === target.href &&
            request.frame() === page.mainFrame()
        )
            reading = request
    }
    page.on('request', observe)
    try {
        await navigate()
        // A document-based assertion can itself wait on a pending navigation.
        // Bound the commit event, then check the exact current URL and response.
        await page.waitForURL(target.href, {
            waitUntil: 'commit',
            timeout: 5_000,
        })
        expect(page.url()).toBe(target.href)
        expect(
            reading?.existingResponse()?.status(),
            'reading document HTTP status'
        ).toBe(200)
    } catch (cause) {
        const status = reading?.existingResponse()?.status() ?? 'none'
        throw new Error(
            `Reading navigation: requested=${!!reading}, HTTP=${status}, committed=${page.url() === target.href}`,
            { cause }
        )
    } finally {
        page.off('request', observe)
    }
}
