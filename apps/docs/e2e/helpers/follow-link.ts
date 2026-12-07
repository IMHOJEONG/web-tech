import type { Locator, Page } from '@playwright/test'

export async function followNavigation(
    page: Page,
    pathname: string,
    navigate: () => Promise<unknown>
) {
    const destination = new URL(pathname, page.url()).href
    // Navigation has its own deadline; the 5s UI assertion budget is not a route budget.
    await Promise.all([
        page.waitForURL(destination, { waitUntil: 'commit' }),
        navigate(),
    ])
}

export function followLink(page: Page, link: Locator, pathname: string) {
    return followNavigation(page, pathname, () => link.click())
}
