import { expect, test, type Page } from '@playwright/test'
import { expectSettledMainLandmark } from './helpers/main-landmark'
import { waitForArticleBody } from './helpers/article-ready'

async function expectActiveSection(
    page: Page,
    locale: string,
    section: string
) {
    for (const id of ['desktop-navigation', 'mobile-bottom-nav']) {
        const active = page.getByTestId(id).locator('a[aria-current="page"]')
        if (id === 'mobile-bottom-nav' && section === 'docs') {
            await expect(active).toHaveCount(0)
            continue
        }
        await expect(active).toHaveCount(1)
        await expect(active).toHaveAttribute('href', `/${locale}/${section}`)
    }

    const trigger = page.getByTestId('mobile-nav-drawer-trigger')
    if (page.viewportSize()!.width < 640) {
        await expect(trigger).toBeVisible()
        await expect(trigger).toBeEnabled()
        await trigger.click()
        const drawer = page.getByRole('dialog')
        await expect(drawer).toBeVisible()
        const active = drawer.locator('a[aria-current="page"]')
        await expect(active).toHaveCount(1)
        await expect(active).toHaveAttribute('href', `/${locale}/${section}`)
        await page.keyboard.press('Escape')
        await expect(drawer).toHaveCount(0)
    }
}

for (const locale of ['ko', 'en']) {
    test(`${locale}: home and Feed have distinct current links across keyboard and history navigation`, async ({
        page,
        isMobile,
    }) => {
        const home = `/${locale}`
        const banner = page.getByRole('banner')
        const brand = banner.getByRole('link', {
            name: 'HEAP-FORGE',
            exact: true,
        })
        const menu = page.getByTestId(
            isMobile ? 'mobile-bottom-nav' : 'desktop-navigation'
        )
        const feed = menu.getByRole('link', { name: 'Feed', exact: true })
        const current = 'a[aria-current]'
        const checkDestination = async (onHome: boolean) => {
            const path = onHome ? home : `${home}/feed`
            await expect(page).toHaveURL(path)
            await expectSettledMainLandmark(page)
            await expect(brand).toBeVisible()
            await expect(brand).toHaveAttribute('href', home)
            await expect(feed).toBeVisible()
            await expect(feed).toHaveAttribute('href', `${home}/feed`)
            await expect(menu.locator(current)).toHaveCount(onHome ? 0 : 1)
            await expect(onHome ? brand : feed).toHaveAttribute(
                'aria-current',
                'page'
            )
            await expect(onHome ? feed : brand).not.toHaveAttribute(
                'aria-current',
                /.+/
            )
            if (!isMobile) return

            await expect(feed.locator('svg')).toHaveAttribute(
                'aria-hidden',
                'true'
            )
            const feedIcon = await feed.locator('svg').innerHTML()
            const trigger = page.getByTestId('mobile-nav-drawer-trigger')
            await expect(trigger).toBeEnabled()
            await trigger.press('Enter')
            const drawer = page.getByRole('dialog')
            await expect(drawer).toBeVisible()
            const active = drawer.locator(current)
            await expect(active).toHaveCount(1)
            await expect(active).toHaveAttribute('href', path)
            await expect(active).toHaveAttribute('aria-current', 'page')
            await expect(active).toHaveAccessibleName(
                onHome ? 'HEAP-FORGE' : 'Feed'
            )
            const drawerFeed = drawer.getByRole('link', {
                name: 'Feed',
                exact: true,
            })
            await expect(drawerFeed.locator('svg')).toHaveAttribute(
                'aria-hidden',
                'true'
            )
            expect(await drawerFeed.locator('svg').innerHTML()).toBe(feedIcon)
            await page.keyboard.press('Escape')
            await expect(drawer).toHaveCount(0)
            await expect(trigger).toBeFocused()
        }

        await page.goto(home)
        await checkDestination(true)
        await feed.press('Enter')
        await checkDestination(false)
        await page.goBack()
        await checkDestination(true)
        await page.goForward()
        await expect(page).toHaveURL(`${home}/feed`)
        await brand.press('Enter')
        await expect(page).toHaveURL(home)
        await expect(brand).toHaveAttribute('aria-current', 'page')
    })

    test(`${locale}: shell menus agree for index, canonical and legacy articles`, async ({
        page,
    }) => {
        test.setTimeout(120_000)
        page.setDefaultTimeout(10_000)
        const hydrationErrors: string[] = []
        const recordError = (message: string) => {
            if (/hydration|hydrated|did not match|#418|#423/i.test(message)) {
                hydrationErrors.push(message)
            }
        }
        page.on('pageerror', (error) => recordError(error.message))
        page.on('console', (message) => {
            if (message.type() === 'error') recordError(message.text())
        })
        await page.emulateMedia({ reducedMotion: 'reduce' })

        for (const [path, section] of [
            ['/docs?q=React', 'docs'],
            ['/docs/ui-ux/focus-management-checklist', 'ui-ux'],
            ['/docs/category/fe/react/server-client-component-boundary', 'web'],
            ['/category/fe/react/server-client-component-boundary', 'web'],
        ] as const) {
            await page.goto(`/${locale}${path}`)
            if (path.startsWith('/category/')) {
                await expect(page).toHaveURL(
                    new RegExp(`/${locale}/docs${path}$`)
                )
            }
            await expectSettledMainLandmark(page)
            if (section !== 'docs') await waitForArticleBody(page)
            await expectActiveSection(page, locale, section)
        }

        const mobile = page.viewportSize()!.width < 640
        if (mobile) {
            const trigger = page.getByTestId('mobile-nav-drawer-trigger')
            await expect(trigger).toBeEnabled()
            await trigger.click()
        }
        const menu = mobile
            ? page.getByRole('dialog')
            : page.getByTestId('desktop-navigation')
        await menu.locator(`a[href="/${locale}/mobile"]`).click()
        await expect(page).toHaveURL(new RegExp(`/${locale}/mobile$`))
        await expect(page.getByRole('dialog')).toHaveCount(0)
        await expectActiveSection(page, locale, 'mobile')
        await page.goBack()
        await expectActiveSection(page, locale, 'web')
        expect(hydrationErrors).toEqual([])
    })
}
