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

test('landing geometry rejects a hidden completed section until its pending shell is replaced', async ({
    page,
}) => {
    await page.setContent(
        '<main><section data-page-pending="landing-notes">Loading</section><section data-testid="landing-topics">Topics</section></main><div hidden id="completed"><section data-testid="landing-latest-notes">Recent notes</section></div>'
    )
    const oldNotes = page.getByTestId('landing-latest-notes')
    await expect(oldNotes).toHaveCount(1)
    expect(await oldNotes.boundingBox()).toBeNull()
    let settled = false
    const ready = expectSettledMainLandmark(page).then((main) => {
        settled = true
        return main
    })
    await expect(page.locator('[data-page-pending]')).toHaveCount(1)
    expect(settled).toBe(false)
    // This independent document has no React-owned DOM.
    await page.evaluate(() => {
        const notes = document.querySelector(
            '[data-testid="landing-latest-notes"]'
        )!
        document.querySelector('[data-page-pending]')!.replaceWith(notes)
        document.getElementById('completed')!.remove()
    })
    const main = await ready
    const bounds = await main.getByTestId('landing-latest-notes').boundingBox()
    expect(bounds).not.toBeNull()
    expect(bounds!.height).toBeGreaterThan(0)
})
