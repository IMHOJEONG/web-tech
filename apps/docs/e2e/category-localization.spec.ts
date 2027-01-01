import { expect, test } from '@playwright/test'
import ko from '../shared/message/ko.json' with { type: 'json' }
import en from '../shared/message/en.json' with { type: 'json' }
import { expectSettledMainLandmark } from './helpers/main-landmark'
import { followLink, followNavigation } from './helpers/follow-link'

for (const [locale, { category: copy, navigation }] of [
    ['ko', ko],
    ['en', en],
] as const) {
    test(`${locale}: category index localizes navigation and summaries`, async ({
        page,
    }) => {
        await page.goto(`/${locale}/category`)
        const main = page.getByRole('main')
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(
            copy.index.title
        )
        await expect(
            main.getByRole('heading', {
                name: copy.index.topicsTitle,
                exact: true,
            })
        ).toBeVisible()
        await expect(
            main.getByText(copy.summaries.groups.fe, { exact: true })
        ).toBeVisible()
        await expect(page.locator('[data-slot="sidebar"]')).toHaveCount(0)
        const groups = main
            .locator('section')
            .filter({
                has: page.getByRole('heading', {
                    name: copy.index.groupsTitle,
                    exact: true,
                }),
            })
            .getByRole('link')
        await expect(groups).toHaveCount(4)
        await expect(main.getByRole('link')).toHaveCount(10)
        await expect
            .poll(() =>
                groups.evaluateAll((cards) =>
                    cards.every(
                        (card) => card.scrollHeight <= card.clientHeight + 1
                    )
                )
            )
            .toBe(true)
        const link = main.locator(`a[href="/${locale}/category/fe"]`)
        await expect(link).toHaveCount(1)
        await followLink(page, link, `/${locale}/category/fe`)
        await expect(page).toHaveURL(`/${locale}/category/fe`)
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(
            copy.main.title
        )
    })

    test(`${locale}: topic shortcuts precede groups and support keyboard navigation`, async ({
        page,
    }) => {
        const index = `/${locale}/category`
        await page.goto(index)
        const main = await expectSettledMainLandmark(page)
        const links = main.getByRole('link')
        const topics = [
            'fe/react',
            'fe/browser',
            'be/node-js',
            'computer-science/os',
            'computer-science/network',
            'infra/containers',
        ]
        await expect(links).toHaveCount(10)
        await page.evaluate(() => document.fonts.ready)
        for (const [i, topic] of topics.entries()) {
            const link = links.nth(i)
            await expect(link).toHaveAttribute('href', `${index}/${topic}`)
            await expect(link).toBeInViewport({ ratio: 1 })
            await expect(link.locator('svg')).toHaveAttribute(
                'aria-hidden',
                'true'
            )
            expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(
                44
            )
        }
        await links.first().focus()
        await page.keyboard.press('Tab')
        const browser = links.nth(1)
        await expect(browser).toBeFocused()
        await expect(browser).toHaveAccessibleName('Browser (FE)')
        await followNavigation(page, index + '/fe/browser', () =>
            page.keyboard.press('Enter')
        )
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(
            copy.sub.title.replace('{topic}', 'Browser')
        )
    })

    test(`${locale}: mobile category choices clear the bottom menu and reflow with large text`, async ({
        page,
        isMobile,
    }) => {
        test.skip(!isMobile, 'Mobile bottom navigation')
        const index = `/${locale}/category`
        for (const path of [index, index + '/fe']) {
            await page.setViewportSize({ width: 390, height: 844 })
            await page.goto(path)
            const main = await expectSettledMainLandmark(page)
            const topics = main.locator(
                'a[href*="/category/fe/"], a[href*="/category/be/"], a[href*="/category/computer-science/"], a[href*="/category/infra/"]'
            )
            const count = path === index ? 6 : 2
            await expect(topics).toHaveCount(count)
            await expect(main.getByRole('link')).toHaveCount(
                path === index ? 10 : 2
            )
            if (path !== index) {
                await expect(
                    main.getByRole('heading', { level: 2 })
                ).toHaveText(['React', 'Browser'])
                await expect(
                    main.getByText(copy.latestUpdate, { exact: true })
                ).toHaveCount(2)
            }
            const menu = page.getByRole('navigation', {
                name: navigation.mobileAriaLabel,
            })
            await expect(menu).toBeVisible()
            await page.evaluate(() => document.fonts.ready)
            const top = (await menu.boundingBox())!.y
            for (let i = 0; i < count; i++) {
                const link = topics.nth(i)
                await expect(link).toBeInViewport({ ratio: 1 })
                const box = (await link.boundingBox())!
                expect(box.y + box.height).toBeLessThanOrEqual(top)
            }
            await page.setViewportSize({ width: 320, height: 844 })
            await page.addStyleTag({
                content: 'html {font-size: 200% !important}',
            })
            await page.evaluate(() => document.fonts.ready)
            if (path === index) {
                const first = (await topics.first().boundingBox())!
                const second = (await topics.nth(1).boundingBox())!
                expect(second.y).toBeGreaterThanOrEqual(first.y + first.height)
            }
            expect(
                await page.evaluate(() => document.documentElement.scrollWidth)
            ).toBeLessThanOrEqual(320)
            await expect
                .poll(() =>
                    main
                        .getByRole('link')
                        .evaluateAll((cards) =>
                            cards
                                .filter(
                                    (card) =>
                                        card.scrollWidth >
                                            card.clientWidth + 1 ||
                                        card.scrollHeight >
                                            card.clientHeight + 1
                                )
                                .map((card) => card.getAttribute('href'))
                        )
                )
                .toEqual([])
        }
    })

    test(`${locale}: category navigation marks one current topic and returns to the index`, async ({
        page,
    }) => {
        const index = `/${locale}/category`
        await page.goto(`${index}/fe/react`)
        await expect(
            page.getByRole('main').getByRole('heading', { level: 1 })
        ).toHaveText(copy.sub.title.replace('{topic}', 'React'))
        const nav = page.getByRole('navigation', {
            name: copy.index.groupsLabel,
            exact: true,
        })
        if (page.viewportSize()!.width >= 768) {
            await expect(nav).toBeVisible()
            const current = nav.locator('[aria-current="page"]')
            await expect(current).toHaveCount(1)
            await expect(current).toHaveAttribute('href', `${index}/fe/react`)
            const branches = nav.locator('[data-sidebar="menu-sub"]')
            await expect(branches).toHaveCount(4)
            await expect(branches.getByRole('link')).toHaveCount(6)
            const icons = nav.locator('li > a > svg')
            await expect(icons).toHaveCount(10)
            expect(
                await icons.evaluateAll((nodes) =>
                    nodes.every((node) => {
                        const { width, height } = node.getBoundingClientRect()
                        return width === 16 && height === 16
                    })
                )
            ).toBe(true)
            const browser = nav.getByRole('link', {
                name: 'Browser',
                exact: true,
            })
            await browser.focus()
            await browser.press('Enter')
            await expect(page).toHaveURL(`${index}/fe/browser`)
            await expect(current).toHaveAttribute('href', `${index}/fe/browser`)
        } else {
            await expect(nav).not.toBeVisible()
        }
        await followLink(
            page,
            page.getByRole('link', { name: copy.index.label, exact: true }),
            index
        )
        await expect(
            page.getByRole('main').getByRole('heading', { level: 1 })
        ).toHaveText(copy.index.title)
    })

    test(`${locale}: technical topics localize summaries and keep document titles`, async ({
        page,
    }) => {
        await page.goto(`/${locale}/category/fe`)
        const main = page.getByRole('main')
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(
            copy.main.title
        )
        await expect(
            main.getByText(copy.summaries.topics.react, { exact: true })
        ).toBeVisible()
        await followLink(
            page,
            main.locator(`a[href="/${locale}/category/fe/react"]`),
            `/${locale}/category/fe/react`
        )
        await expect(page).toHaveURL(`/${locale}/category/fe/react`)
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(
            copy.sub.title.replace('{topic}', 'React')
        )
        await expect(
            main.getByText(copy.summaries.topics.react, { exact: true })
        ).toBeVisible()
        await expect(
            main.getByRole('heading', {
                name: copy.sub.documentsTitle,
                exact: true,
            })
        ).toBeVisible()
        await expect(
            main.getByText(copy.latestUpdate, { exact: true })
        ).toBeVisible()
        await expect(
            main.locator(
                `a[href="/${locale}/docs/category/fe/react/server-client-component-boundary"]`
            )
        ).toContainText('Server Component와 Client Component 경계')
    })

    test(`${locale}: topic statistics localize labels but preserve article language`, async ({
        page,
    }) => {
        await page.goto(`/${locale}/category/be/node-js`)
        const main = page.getByRole('main')
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(
            copy.sub.title.replace('{topic}', 'Node.js')
        )
        await expect(
            main.getByText(copy.summaries.topics['node-js'], { exact: true })
        ).toBeVisible()
        await expect(
            main
                .locator('.ds-panel-muted')
                .getByText(copy.documentCountLabel, { exact: true })
        ).toBeVisible()
        await expect(
            main.getByText(copy.latestUpdate, { exact: true })
        ).toBeVisible()
        await expect(
            main.locator(
                `a[href="/${locale}/docs/category/be/node-js/http-timeout-retry-boundary"]`
            )
        ).toContainText('HTTP Timeout과 Retry 경계')
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth > window.innerWidth
            )
        ).toBe(false)
    })
}
