import { expect, type Page } from '@playwright/test'

export async function expectSettledMainLandmark(page: Page) {
    await expect(page.locator('[data-page-pending]')).toHaveCount(0)
    const main = page.getByRole('main')
    await expect(main).toHaveCount(1)
    await expect(main).toBeVisible()
    return main
}
