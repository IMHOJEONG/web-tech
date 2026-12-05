import { expect, type Page } from '@playwright/test'

export async function waitForArticleBody(page: Page) {
    await expect(page.locator('[data-page-pending="article"]')).toHaveCount(0)
    // Completed streams may retain a hidden copy; visible duplicates still fail.
    const body = page.locator('.mdx-wrapper:visible')
    await expect(body).toHaveCount(1)
    await expect(body).toBeVisible()
}
