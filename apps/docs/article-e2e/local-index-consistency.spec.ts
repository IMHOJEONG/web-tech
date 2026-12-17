import { expect, test, type Page } from '@playwright/test'
import { expectSettledMainLandmark } from '../e2e/helpers/main-landmark'

async function visibleIndexCard(page: Page, href: string, check = expect) {
    const main = await expectSettledMainLandmark(page)
    const card = main.locator(`a[href="${href}"]`).filter({ visible: true })
    await check(card).toHaveCount(1)
    return card
}

async function expectIndexCard(
    page: Page,
    href: string,
    title: string,
    summary: string,
    check = expect
) {
    // A hidden streamed copy can match the href before the real card is visible.
    const card = await visibleIndexCard(page, href, check)
    await check(card).toContainText(title)
    await check(card).toContainText(summary)
    // Visibility must not mask a duplicate left in the completed document.
    await check(page.locator('main')).toHaveCount(1)
    await check(page.locator(`main a[href="${href}"]`)).toHaveCount(1)
    await check(card).toBeVisible()
}

for (const locale of ['ko', 'en']) {
    test(`${locale}: category and search share local document metadata`, async ({
        page,
    }) => {
        const title = 'Server Component와 Client Component 경계'
        const summary =
            'React 기반 앱에서 서버 컴포넌트와 클라이언트 컴포넌트를 나눌 때의 판단 기준을 정리합니다.'
        const href = `/${locale}/docs/category/fe/react/server-client-component-boundary`
        for (const route of [
            `/${locale}/category/fe/react`,
            `/${locale}/docs?q=${encodeURIComponent(title)}`,
        ]) {
            await page.goto(route)
            await expectIndexCard(
                page,
                href,
                title,
                route.includes('/docs?q=')
                    ? '경계를 먼저 정해야 하는 이유'
                    : summary
            )
        }
    })
}

const href = '/docs/example'
const link = `<a href="${href}">Title Summary</a>`
const hiddenCopy = `<div hidden><main>${link}</main></div>`

test('a streamed copy cannot satisfy the visible card or final DOM check', async ({
    page,
}) => {
    await page.setContent(hiddenCopy)
    const previous = page.locator(`main a[href="${href}"]`)
    await expect(previous).toHaveCount(1)
    await expect(previous).toBeHidden()

    await page.setContent(`<main>${link}</main>${hiddenCopy}`)
    await expect(previous).toHaveCount(2)
    await expect(previous.textContent()).rejects.toThrow(
        /strict mode violation/
    )
    const card = await visibleIndexCard(page, href)
    await expect(card).toBeVisible()
    await page.setContent(`<main>${link}</main>`)
    await expectIndexCard(page, href, 'Title', 'Summary')
})

for (const [scenario, contents] of [
    ['two visible cards', link + link],
    ['a retained hidden card', link + `<div hidden>${link}</div>`],
    ['only a hidden card', `<div hidden>${link}</div>`],
] as const) {
    test(`index rejects ${scenario}`, async ({ page }) => {
        await page.setContent(`<main><h1>Index</h1>${contents}</main>`)
        await expect(page.getByRole('main')).toBeVisible()
        // Static negative fixtures never settle; real navigation uses the suite defaults.
        const probe = expect.configure({ timeout: 300 })
        await expect(
            expectIndexCard(page, href, 'Title', 'Summary', probe)
        ).rejects.toThrow(/toHaveCount/)
    })
}
