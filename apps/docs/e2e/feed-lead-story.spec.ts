import { expect, test } from '@playwright/test'
import { expectEditorialPreview } from './helpers/document-preview'

const whitespace = { x: 8, y: 8 }

for (const locale of ['ko', 'en']) {
    for (const theme of ['light', 'dark']) {
        test(`${locale}/${theme}: journal lead opens through title, whitespace and keyboard`, async ({
            page,
            request,
        }, testInfo) => {
            await page.addInitScript(
                (value) => localStorage.setItem('theme', value),
                theme
            )
            await page.emulateMedia({ reducedMotion: 'reduce' })
            await page.goto(`/${locale}/feed`)
            const section = page.getByTestId('feed-lead-story')
            const card = section.getByRole('link')
            const heading = card.getByRole('heading', { level: 2 })
            const thumbnail = card.locator('img')

            await expect(card).toHaveCount(1)
            await expect(heading).toBeVisible()
            await expect(card).toHaveAccessibleName(
                (await heading.innerText()).trim()
            )
            await expect(card.locator('a, button, input')).toHaveCount(0)
            await expect(card.locator('svg')).toHaveCount(0)
            await expect(
                section.getByText('READ ARTICLE', { exact: true })
            ).toHaveCount(0)
            await expect(
                section.getByRole('heading', {
                    level: 1,
                    name:
                        locale === 'ko' ? '먼저 읽어볼 글' : 'Featured article',
                    exact: true,
                })
            ).toBeVisible()
            await expectEditorialPreview(card)
            if (await thumbnail.count())
                await expect
                    .poll(() =>
                        thumbnail.evaluate(
                            (img: HTMLImageElement) =>
                                img.complete && img.naturalWidth > 0
                        )
                    )
                    .toBe(true)
            if (theme === 'dark') {
                await expect(page.locator('html')).toHaveClass(/\bdark\b/)
            } else {
                await expect(page.locator('html')).not.toHaveClass(/\bdark\b/)
            }

            const width = page.viewportSize()!.width
            const imageBounds = (await thumbnail.count())
                ? await thumbnail.boundingBox()
                : null
            const cardBounds = (await card.boundingBox())!
            const headingBounds = (await heading.boundingBox())!
            expect(cardBounds.x).toBeGreaterThanOrEqual(0)
            expect(cardBounds.x + cardBounds.width).toBeLessThanOrEqual(width)
            if (imageBounds && width >= 768) {
                expect(imageBounds.x).toBeGreaterThan(
                    headingBounds.x + headingBounds.width
                )
                expect(imageBounds.width).toBeLessThanOrEqual(288)
            } else if (imageBounds) {
                expect(imageBounds.y).toBeGreaterThan(
                    headingBounds.y + headingBounds.height
                )
            }
            await section.screenshot({
                path: testInfo.outputPath('feed-lead-story.png'),
            })

            const href = await card.getAttribute('href')
            expect(href).toMatch(new RegExp(`^/${locale}/(docs|category)/`))
            const destination = new URL(href!, page.url()).href
            if (process.env.NODE_ENV !== 'production') {
                // Compile the dev route outside the browser, not in its router cache.
                await test.step('prepare the development article route', async () => {
                    const response = await request.head(destination, {
                        maxRedirects: 0,
                    })
                    expect(response.status()).toBe(200)
                })
            }
            await card.click({ position: whitespace })
            await expect(page).toHaveURL(destination)
            await page.goBack()
            await heading.click()
            await expect(page).toHaveURL(destination)
            await page.goBack()
            await card.focus()
            await expect(card).toBeFocused()
            await card.press('Enter')
            await expect(page).toHaveURL(destination)
        })
    }
}

test('mobile lead whitespace still requires the article response before URL success', async ({
    page,
    isMobile,
}) => {
    test.skip(!isMobile, 'Mobile lead navigation control')
    const held = new Set<string>()
    let release = () => {}
    const gate = new Promise<void>((resolve) => {
        release = resolve
    })
    await page.route(/\/ko\/(docs|category)\//, async (route) => {
        const req = route.request()
        if (req.headers().rsc !== '1') return route.continue()
        const response = await route.fetch({ maxRedirects: 0 })
        if (response.status() === 200) held.add(new URL(req.url()).pathname)
        await gate
        await route.fulfill({ response })
    })
    try {
        await page.goto('/ko/feed')
        await expect(
            page.getByTestId('mobile-nav-drawer-trigger')
        ).toBeEnabled()
        const card = page.getByTestId('feed-lead-story').getByRole('link')
        const href = await card.getAttribute('href')
        expect(href).toMatch(/^\/ko\/(docs|category)\//)
        const destination = new URL(href!, page.url())
        const title = await card.getByRole('heading', { level: 2 }).innerText()
        await card.click({ position: whitespace })
        await expect.poll(() => held.has(destination.pathname)).toBe(true)
        await expect(page.locator('html')).toHaveClass(/\bnprogress-busy\b/)
        // A click or a progress bar alone must never count as arrival.
        await expect(expect(page).toHaveURL(destination.href)).rejects.toThrow(
            /toHaveURL/
        )
        await expect(page).toHaveURL('/ko/feed')
        release()
        await expect(page).toHaveURL(destination.href)
        await expect(
            page.getByRole('main').getByRole('heading', { level: 1 })
        ).toHaveText(title)
    } finally {
        release()
        await page.unrouteAll({ behavior: 'wait' })
    }
})

test('lead card stays inside the viewport at narrow and intermediate widths', async ({
    page,
}) => {
    test.skip(page.viewportSize()?.width !== 1280, 'Run width sweep once.')
    await page.goto('/ko/feed')
    const section = page.getByTestId('feed-lead-story')
    for (const width of [320, 640, 767, 1024]) {
        await page.setViewportSize({ width, height: 844 })
        const card = section.getByRole('link')
        await expect(card).toBeVisible()
        expect(
            await card.evaluate(
                (element) => element.scrollWidth <= element.clientWidth
            )
        ).toBe(true)
        const bounds = (await card.boundingBox())!
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
        await expectEditorialPreview(card)
    }
    await page.getByRole('link', { name: 'WEB', exact: true }).click()
    await expect(page).toHaveURL(/\/ko\/feed\?topic=web$/)
    await expect(section.getByRole('link')).toBeVisible()
})
