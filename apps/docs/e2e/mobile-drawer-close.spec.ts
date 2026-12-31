import { expect, test } from '@playwright/test'
import { openDrawerWithKeyboard } from './helpers/keyboard-drawer'
import ko from '../shared/message/ko.json' with { type: 'json' }
import en from '../shared/message/en.json' with { type: 'json' }

for (const theme of ['light', 'dark']) {
    for (const reducedMotion of ['no-preference', 'reduce'] as const) {
        test(`${theme}/${reducedMotion}: mobile drawer has one custom close button and restores focus`, async ({
            page,
        }, info) => {
            test.skip(
                info.project.name !== 'chromium-mobile',
                'Mobile drawer coverage.'
            )
            await page.addInitScript(
                (value) => localStorage.setItem('theme', value),
                theme
            )
            await page.emulateMedia({ reducedMotion })
            await page.goto('/ko/about')
            if (theme === 'dark')
                await expect(page.locator('html')).toHaveClass(/\bdark\b/)
            else await expect(page.locator('html')).not.toHaveClass(/\bdark\b/)

            const trigger = page.getByTestId('mobile-nav-drawer-trigger')
            const drawer = page.getByRole('dialog')
            await trigger.click()
            const close = drawer.getByRole('button', {
                name: '내비게이션 메뉴 닫기',
                exact: true,
            })
            await expect(close).toHaveCount(1)
            await expect(close).toBeVisible()
            await expect(
                drawer.getByRole('button', { name: 'Close', exact: true })
            ).toHaveCount(0)
            await expect(drawer.locator(':scope > button')).toHaveCount(0)
            await close.click()
            await expect(drawer).toHaveCount(0)
            await expect(trigger).toBeFocused()
            await expect(
                page.locator('[data-slot="sheet-overlay"]')
            ).toHaveCount(0)
            await expect(
                page.locator('header[aria-hidden="true"]')
            ).toHaveCount(0)
            await expect(page.locator('main[aria-hidden="true"]')).toHaveCount(
                0
            )

            await trigger.click()
            await expect(drawer).toBeVisible()
            for (const key of ['Tab', 'Shift+Tab']) {
                for (let index = 0; index < 15; index++) {
                    await page.keyboard.press(key)
                    expect(
                        await drawer.evaluate((node) => {
                            const active = document.activeElement
                            const adjacentGuard =
                                (active === node.previousElementSibling ||
                                    active === node.nextElementSibling) &&
                                active?.matches('[data-base-ui-focus-guard]')
                            return (
                                node.contains(active) || Boolean(adjacentGuard)
                            )
                        })
                    ).toBe(true)
                    // Base UI redirects its focus guards on the next animation frame.
                    await expect
                        .poll(
                            () =>
                                drawer.evaluate((node) =>
                                    node.contains(document.activeElement)
                                ),
                            { timeout: 1000, intervals: [16, 32, 50] }
                        )
                        .toBe(true)
                }
            }
            await page.mouse.click(385, 400)
            await expect(drawer).toHaveCount(0)
            await expect(trigger).toBeFocused()

            await trigger.press('Enter')
            await expect(drawer).toBeVisible()
            await page.keyboard.press('Escape')
            await expect(drawer).toHaveCount(0)
            await expect(trigger).toBeFocused()
            await expect(
                page.locator('[data-slot="sheet-overlay"]')
            ).toHaveCount(0)
            await expect(
                page.locator('header[aria-hidden="true"]')
            ).toHaveCount(0)
            await expect(page.locator('main[aria-hidden="true"]')).toHaveCount(
                0
            )
        })
    }
}

for (const [locale, copy] of [
    ['ko', ko],
    ['en', en],
] as const) {
    test(`${locale}: mobile drawer offers reading destinations before channels`, async ({
        page,
        isMobile,
    }) => {
        test.skip(!isMobile, 'Mobile drawer coverage.')
        await page.setViewportSize({ width: 320, height: 410 })
        await page.goto(`/${locale}/docs`)
        const trigger = page.getByTestId('mobile-nav-drawer-trigger')
        await openDrawerWithKeyboard(trigger)
        const drawer = page.getByRole('dialog', {
            name: copy.header.drawer.title,
        })
        const nav = drawer.getByRole('navigation', {
            name: copy.navigation.primaryAriaLabel,
        })
        const close = drawer.getByRole('button', {
            name: copy.header.drawer.closeAriaLabel,
        })
        await expect(drawer.getByRole('button')).toHaveCount(1)
        await expect(close).toBeVisible()
        await expect(drawer).not.toContainText(
            /운영 상태|Runtime Status|원격 콘텐츠|Remote Content/
        )
        const routes = [
            [copy.navigation.docs, `/${locale}/docs`],
            [copy.category.index.label, `/${locale}/category`],
            [
                new RegExp(`^${copy.offline.library}`),
                `/offline.html?lang=${locale}`,
            ],
            ['Feed', `/${locale}/feed`],
            ['Web', `/${locale}/web`],
            ['Mobile', `/${locale}/mobile`],
            ['UI/UX', `/${locale}/ui-ux`],
            ['About', `/${locale}/about`],
        ] as const
        const links = nav.getByRole('link')
        await expect(links).toHaveCount(routes.length)
        await expect(drawer.getByRole('link')).toHaveCount(routes.length + 1)
        await expect(nav.locator('[aria-current]')).toHaveAttribute(
            'href',
            `/${locale}/docs`
        )
        // A fractional translation during the slide can distort the 44px target.
        await drawer.evaluate(async (el) => {
            await Promise.all(
                el.getAnimations().map((animation) => animation.finished)
            )
        })
        await close.focus()
        for (const [i, [name, href]] of routes.entries()) {
            const link = links.nth(i)
            await expect(link).toHaveAttribute('href', href)
            await expect(link).toHaveAccessibleName(name)
            await page.keyboard.press('Tab')
            await expect(link).toBeFocused()
            await expect(link).toBeInViewport()
        }
        await expect(close).toBeInViewport()
        for (const control of [close, ...(await links.all())]) {
            const box = await control.boundingBox()
            expect(box?.height).toBeGreaterThanOrEqual(44)
            expect(box?.width).toBeGreaterThanOrEqual(44)
        }
        const topic = nav.getByRole('link', { name: copy.category.index.label })
        await topic.focus()
        await topic.press('Enter')
        await expect(page).toHaveURL(`/${locale}/category`)
        await expect(drawer).toHaveCount(0)
        await openDrawerWithKeyboard(trigger)
        await expect(topic).toHaveAttribute('aria-current', 'page')
        await expect(nav.locator('[aria-current]')).toHaveCount(1)
        await page.evaluate(() => {
            document.documentElement.style.fontSize = '200%'
        })
        const count = nav.locator(
            'a[href*="offline.html"] span[aria-hidden="true"]'
        )
        await expect(count).toHaveText('0')
        await expect(close).toBeInViewport({ ratio: 1 })
        for (const region of [drawer, nav, ...(await links.all())]) {
            expect(
                await region.evaluate((el) => el.scrollWidth - el.clientWidth)
            ).toBe(0)
        }
        await close.click()
        await expect(trigger).toBeFocused()
    })
}
