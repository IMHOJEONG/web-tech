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
