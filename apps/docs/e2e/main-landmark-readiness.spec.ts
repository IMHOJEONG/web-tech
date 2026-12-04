import { expect, test } from '@playwright/test'
import { expectSettledMainLandmark } from './helpers/main-landmark'

test('geometry uses the accessible main instead of a hidden streamed copy', async ({
    page,
}) => {
    await page.setContent(
        '<main>Completed category</main><div hidden><main>Streamed copy</main></div>'
    )
    await expect(page.locator('main')).toHaveCount(2)
    await expect(
        page
            .locator('main')
            .evaluate((element) => element.getBoundingClientRect())
    ).rejects.toThrow(/strict mode violation/)
    const main = await expectSettledMainLandmark(page)
    await expect(main).toHaveText('Completed category')
    expect(
        await main.evaluate((element) => element.getBoundingClientRect().width)
    ).toBeGreaterThan(0)
})

for (const state of ['missing', 'duplicate', 'pending'] as const) {
    test(`settled main rejects a ${state} standalone document`, async ({
        page,
    }) => {
        await page.setContent(
            state === 'missing'
                ? '<p>No main landmark</p>'
                : state === 'duplicate'
                  ? '<main>One</main><main>Two</main>'
                  : '<main data-page-pending="category-index">Loading</main>'
        )
        await expect(expectSettledMainLandmark(page)).rejects.toThrow()
    })
}
