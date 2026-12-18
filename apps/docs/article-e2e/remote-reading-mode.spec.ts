import { expect, test } from '@playwright/test'

const path = '/ko/docs/web/article-e2e-remote'

test('only the reader can hide the site chrome, not remote article attributes', async ({
    page,
}) => {
    await page.goto(path)
    const content = page.locator('[data-topic="fixture"]')
    await expect(content).toBeVisible()
    const header = page.getByRole('banner')
    await expect(header).toBeVisible()
    await expect(content).not.toHaveAttribute('data-reading-mode')
    await expect(content).not.toHaveAttribute('data-wrap-code')
    const toggle = page.getByRole('button', { name: '본문 집중', exact: true })
    await toggle.click()
    await expect(header).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(header).toBeVisible()
})

test('Escape keeps the same point of a tall image without a text anchor', async ({
    page,
}, testInfo) => {
    // At this breakpoint the sidebar changes the image width on exit.
    if (testInfo.project.name === 'article-desktop') {
        await page.setViewportSize({ width: 1024, height: 844 })
    }
    await page.goto(path)
    const container = page.locator('div[data-topic="fixture"]')
    await expect(container).toBeVisible()
    const toggle = page.getByRole('button', { name: '본문 집중', exact: true })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')

    // Use a decoded image without changing the shared remote fixture or making a request.
    await container.evaluate(async (div) => {
        const image = new Image()
        image.alt = 'Tall diagram'
        image.src =
            'data:image/svg+xml,' +
            encodeURIComponent(
                '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="12000"><rect width="100%" height="100%" fill="blue"/></svg>'
            )
        await image.decode()
        div.append(image)
        const rect = image.getBoundingClientRect()
        window.scrollBy({
            top: rect.top + rect.height * 0.6 - innerHeight / 2,
            behavior: 'instant',
        })
    })
    const image = container.locator(':scope > img')
    const position = () =>
        image.evaluate((element) => {
            const rect = element.getBoundingClientRect()
            const y = innerHeight / 2
            return {
                centered:
                    document.elementFromPoint(rect.left + rect.width / 2, y) ===
                    element,
                height: rect.height,
                fraction: (y - rect.top) / rect.height,
            }
        })
    const before = await position()
    expect(before.centered).toBe(true)
    expect(before.fraction).toBeCloseTo(0.6, 3)
    await page.keyboard.press('Escape')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(toggle).not.toBeInViewport()
    await expect(page.getByRole('main')).toBeFocused()
    const after = await position()
    expect(after.centered).toBe(true)
    if (testInfo.project.name === 'article-desktop') {
        expect(after.height).toBeLessThan(before.height)
    }
    const drift = Math.abs(after.fraction - before.fraction) * after.height
    expect(drift).toBeLessThanOrEqual(2)
})

test('a bare remote pre wraps long tokens only on request', async ({
    page,
}) => {
    await page.goto(path)
    await page.getByRole('button', { name: '본문 집중', exact: true }).click()
    const pre = page.locator('[data-topic="fixture"] pre')
    await expect(pre).toHaveText('token'.repeat(80))
    await expect(pre.locator('code')).toHaveCount(0)
    const overflow = () => pre.evaluate((el) => el.scrollWidth - el.clientWidth)
    await expect.poll(overflow).toBeGreaterThan(1)
    await page.locator('.article-reader-settings summary').click()
    const wrap = page.getByRole('checkbox', { name: '긴 코드 줄바꿈' })
    await wrap.check()
    await expect(pre).toHaveCSS('white-space', 'pre-wrap')
    await expect(pre).toHaveCSS('overflow-wrap', 'anywhere')
    await expect.poll(overflow).toBeLessThanOrEqual(1)
    await wrap.uncheck()
    await expect.poll(overflow).toBeGreaterThan(1)
    await expect(pre).toHaveText('token'.repeat(80))
})
