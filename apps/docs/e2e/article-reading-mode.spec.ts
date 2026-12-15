import { expect, test } from '@playwright/test'

const articlePath = '/docs/web/javascript-event-loop-runtime'

test('keyboard users can enter, adjust and exit reading mode', async ({
    page,
}) => {
    await page.goto(`/ko${articlePath}`)
    const article = page.getByRole('main')
    const toggle = article.getByRole('button', {
        name: '본문 집중',
        exact: true,
    })
    const paragraph = article.locator('.mdx-wrapper p').first()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(paragraph).toBeVisible()
    const originalSize = await paragraph.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).fontSize)
    )

    await page.keyboard.press('Tab')
    await expect(
        page.getByRole('link', { name: '본문으로 바로가기' })
    ).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(article).toBeFocused()
    const articleUrl = page.url()
    await page.keyboard.press('Tab')
    await expect(toggle).toBeFocused()
    await page.keyboard.press('Space')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(toggle).toBeFocused()
    await expect(page.getByRole('banner')).toBeHidden()
    await expect(page.getByRole('contentinfo')).toBeHidden()
    await expect(page.getByTestId('mobile-bottom-nav')).toBeHidden()
    await expect(page.getByTestId('article-supplementary')).toBeHidden()
    await expect(
        article.getByRole('button', { name: '오프라인 저장' })
    ).toBeHidden()
    await expect(
        article.getByRole('heading', { name: '이벤트 루프를 보는 이유' })
    ).toBeVisible()
    await expect(page).toHaveURL(articleUrl)

    const sizes = article.getByRole('group', { name: '글자 크기' })
    const spacings = article.getByRole('group', { name: '줄 간격' })
    await page.keyboard.press('Tab')
    const settings = article.getByText('글자 설정', { exact: true })
    await expect(settings).toBeFocused()
    await expect(sizes).toBeHidden()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await expect(sizes.getByRole('radio', { name: '100%' })).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(sizes.getByRole('radio', { name: '125%' })).toBeChecked()
    await expect
        .poll(() =>
            paragraph.evaluate((element) =>
                Number.parseFloat(getComputedStyle(element).fontSize)
            )
        )
        .toBeGreaterThan(originalSize)
    await page.keyboard.press('Tab')
    await expect(spacings.getByRole('radio', { name: '기본' })).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect(
        spacings.getByRole('radio', { name: '넓게', exact: true })
    ).toBeChecked()
    await expect
        .poll(() =>
            paragraph.evaluate((element) => {
                const style = getComputedStyle(element)
                return (
                    Number.parseFloat(style.lineHeight) /
                    Number.parseFloat(style.fontSize)
                )
            })
        )
        .toBeCloseTo(2, 1)

    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(settings).toBeFocused()
    await page.keyboard.press('Space')
    await expect(sizes).toBeHidden()
    await expect(spacings).toBeHidden()
    await page.keyboard.press('Shift+Tab')
    await expect(toggle).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(toggle).toBeFocused()
    await expect(sizes).toBeHidden()
    await expect(page.getByRole('banner')).toBeVisible()
    await expect(
        article.getByRole('button', { name: '오프라인 저장' })
    ).toBeVisible()
})

test('reading controls and enlarged text fit a narrow touch viewport', async ({
    page,
    isMobile,
}) => {
    test.skip(!isMobile, '320px touch layout is covered in the mobile project')
    await page.setViewportSize({ width: 320, height: 650 })
    await page.goto(`/en${articlePath}`)
    const article = page.getByRole('main')
    const toggle = article.getByRole('button', {
        name: 'Focus mode',
        exact: true,
    })
    await toggle.tap()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    const settings = article.getByText('Text settings', { exact: true })
    await settings.tap()
    const size = article.getByText('200%', { exact: true })
    const spacing = article.getByText('Wide', { exact: true })
    await size.tap()
    await spacing.tap()
    for (const control of [toggle, settings, size, spacing]) {
        const box = await control.boundingBox()
        expect(box).not.toBeNull()
        expect(box!.height).toBeGreaterThanOrEqual(44)
        expect(box!.x).toBeGreaterThanOrEqual(0)
        expect(box!.x + box!.width).toBeLessThanOrEqual(320)
    }
    await expect
        .poll(() =>
            article.locator('.mdx-wrapper').evaluate((element) => {
                const { clientWidth, scrollWidth } = element
                return scrollWidth - clientWidth
            })
        )
        .toBeLessThanOrEqual(1)

    await article.getByRole('button', { name: 'Exit focus mode' }).tap()
    await expect(toggle).toBeFocused()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await page.reload()
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.tap()
    await settings.tap()
    await expect(article.getByRole('radio', { name: '200%' })).toBeChecked()
    await expect(article.getByRole('radio', { name: 'Wide' })).toBeChecked()
})

test('focus keeps the original article, code disclosure and copy controls', async ({
    page,
}) => {
    await page.goto('/ko/docs/category/be/node-js/node-brotli-runtime-security')
    const main = page.getByRole('main')
    const body = main.getByRole('article', {
        name: 'Brotli synthetic runtime example',
    })
    await expect(body).toHaveAttribute('data-offline-content')
    await expect(main.locator('h1')).toHaveCount(1)
    await expect(
        body.locator(
            'article, nav, .article-reader-toolbar, [data-reading-secondary]'
        )
    ).toHaveCount(0)
    const full = body.locator('details.mdx-code-disclosure')
    await full.locator('summary').click()
    const code = full.locator('pre code')
    await expect(code).toBeVisible()
    const original = await code.innerText()
    const toggle = main.getByRole('button', { name: '본문 집중', exact: true })
    for (const active of [true, false]) {
        await toggle.click()
        await expect(toggle).toHaveAttribute('aria-pressed', String(active))
        await expect(code).toBeVisible()
        await expect(code).toHaveText(original)
        await expect(
            body.getByRole('button', { name: '코드 복사' })
        ).toHaveCount(2)
        await expect(body.locator('.mdx-code-preview')).toBeHidden()
    }
})
