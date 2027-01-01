import { expect, test, type Locator } from '@playwright/test'
import en from '../shared/message/en.json' with { type: 'json' }
import { expectSettledMainLandmark } from './helpers/main-landmark'

const articlePath = '/docs/category/fe/react/server-client-component-boundary'
const copy = en.common.articleLanguage
const noteId = 'article-language-note'

async function expectListNote(scope: Locator) {
    const note = scope.getByTestId(noteId)
    await expect(note).toHaveCount(1)
    await expect(note).toBeVisible()
    await expect(note).toHaveText(copy.list)
    await expect(note.locator('svg')).toHaveAttribute('aria-hidden', 'true')
    await expect(note.locator('a, button, [tabindex]')).toHaveCount(0)
    const link = scope.locator('a[href^="/en/docs/"]:visible').first()
    await expect(link).toBeVisible()
    await expect(link).not.toHaveAccessibleName(new RegExp(copy.list))
    await expect
        .poll(async () => {
            const hint = await note.boundingBox()
            const card = await link.boundingBox()
            return !!hint && !!card && hint.y + hint.height <= card.y
        })
        .toBe(true)
    expect(await note.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
        true
    )
}

for (const path of [
    '',
    '/feed',
    '/web',
    '/mobile',
    '/ui-ux',
    '/category/fe/react',
    '/docs',
    '/docs?q=React',
    '/docs?q=no-match-empty-state-20260923',
]) {
    test(`English ${path || '/'} explains article language once before the first result`, async ({
        page,
    }) => {
        await page.goto('/en' + path)
        const main = await expectSettledMainLandmark(page)
        await expectListNote(main)
    })
}

test('search dialog shows the note only with articles, outside the live count', async ({
    page,
}) => {
    await page.goto('/en/about')
    await expectSettledMainLandmark(page)
    await expect(page.getByTestId(noteId)).toHaveCount(0)
    await page.getByTestId('search-drawer-trigger').click()
    const dialog = page.getByRole('dialog')
    const input = dialog.getByRole('searchbox')
    await input.fill('React')
    await expect(dialog.locator(`a[href="/en${articlePath}"]`)).toBeVisible()
    await expectListNote(dialog)
    await expect(dialog.getByRole('status').getByTestId(noteId)).toHaveCount(0)
    await input.fill('no-match-empty-state-20260923')
    await expect(
        dialog.getByText(en.search.drawer.empty, { exact: true })
    ).toBeVisible()
    await expect(dialog.locator('a[href^="/en/docs/"]')).toHaveCount(0)
    await expect(dialog.getByTestId(noteId)).toHaveCount(0)
})

test('English UI keeps the original article, its canonical and focus mode', async ({
    page,
}) => {
    await page.goto('/ko/feed')
    const feed = await expectSettledMainLandmark(page)
    await expect(feed.getByTestId('feed-lead-story')).toBeVisible()
    await expect(feed.getByTestId(noteId)).toHaveCount(0)
    await page.goto('/ko' + articlePath)
    const original = await expectSettledMainLandmark(page)
    const body = original.locator('article.mdx-wrapper')
    await expect(body).toBeVisible()
    await expect(original.getByTestId(noteId)).toHaveCount(0)
    const text = await body.textContent()
    expect(text).toMatch(/[가-힣]/)
    await page
        .getByRole('link', { name: 'View in English', exact: true })
        .click()
    await expect(page).toHaveURL('/en' + articlePath)
    const main = await expectSettledMainLandmark(page)
    const note = main.getByTestId(noteId)
    await expect(note).toBeVisible()
    await expect(note).toHaveText(copy.article)
    await expect(main.locator('article.mdx-wrapper')).toHaveText(text!)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    for (const [selector, attribute] of [
        ['link[rel="canonical"]', 'href'],
        ['meta[property="og:url"]', 'content'],
    ] as const) {
        const tag = page.locator(selector)
        await expect(tag).toHaveCount(1)
        expect(new URL((await tag.getAttribute(attribute))!).pathname).toBe(
            '/ko' + articlePath
        )
    }
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0)
    const toggle = main.getByRole('button', {
        name: en.articleDetail.readingMode.toggle,
        exact: true,
    })
    await toggle.click()
    await expect(main).toHaveAttribute('data-reading-mode', 'on')
    await expect(note).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(note).toBeVisible()
})

test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false })
    test('English reading routes carry the same hints and stay noindex', async ({
        page,
    }) => {
        for (const path of ['/docs', articlePath]) {
            await page.goto('/en/read' + path)
            const main = await expectSettledMainLandmark(page)
            await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
                'content',
                /noindex/
            )
            if (path === '/docs') await expectListNote(main)
            else {
                await expect(main.locator('article.mdx-wrapper')).toBeVisible()
                await expect(main.getByTestId(noteId)).toHaveText(copy.article)
            }
        }
    })
})
