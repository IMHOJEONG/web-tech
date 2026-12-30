import { expect, test } from '@playwright/test'
import ko from '../shared/message/ko.json' with { type: 'json' }
import en from '../shared/message/en.json' with { type: 'json' }
import { followLink } from './helpers/follow-link'

for (const [locale, { category: copy }] of [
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
