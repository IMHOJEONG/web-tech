import { expect, test, type Locator } from '@playwright/test'
import en from '../shared/message/en.json' with { type: 'json' }
import ko from '../shared/message/ko.json' with { type: 'json' }

const articlePath = '/docs/web/javascript-event-loop-runtime'
const codePath = '/ko/docs/category/be/node-js/node-brotli-runtime-security'

for (const [locale, messages] of Object.entries({ ko, en })) {
    test(`${locale}: article omits unrelated copy and keeps interactive reading labels`, async ({
        page,
    }) => {
        const response = await page.goto(`/${locale}${articlePath}`)
        expect(response?.status()).toBe(200)
        const html = await response!.text()
        for (const copy of [
            messages.staticPages.terms.description,
            messages.rootLanding.hero.description,
        ]) {
            expect(html.includes(copy)).toBe(false)
        }
        const toggle = page.getByRole('button', {
            name: messages.articleDetail.readingMode.toggle,
            exact: true,
        })
        await expect(toggle).toHaveAttribute('aria-pressed', 'false')
        await toggle.click()
        await expect(page.getByRole('main')).toHaveAttribute(
            'data-reading-mode',
            'on'
        )
    })
}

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
    const settings = article.locator('.article-reader-settings summary')
    await expect(settings).toHaveText('글자 설정')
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
    const settings = article.locator('.article-reader-settings summary')
    await expect(settings).toHaveText('Text settings')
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
    await page.goto(codePath)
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

test('table headers and cells follow focus typography only while active', async ({
    page,
}) => {
    await page.goto(
        '/ko/docs/category/fe/browser/critical-rendering-path-diagnosis'
    )
    const body = page.locator('article.mdx-wrapper')
    const table = body.getByRole('table')
    await expect(table).toBeVisible()
    const elements = [
        table,
        table.locator('th').first(),
        table.locator('td').first(),
    ]
    const fontSize = (element: Locator) =>
        element.evaluate((node) => getComputedStyle(node).fontSize)
    const original = await Promise.all(elements.map(fontSize))
    const toggle = page.getByRole('button', { name: '본문 집중', exact: true })
    await toggle.click()
    await page.locator('.article-reader-settings summary').click()
    await page.getByText('200%', { exact: true }).click()
    await expect(page.getByRole('radio', { name: '200%' })).toBeChecked()
    const enlarged = await fontSize(body)
    expect(parseFloat(enlarged)).toBeGreaterThan(parseFloat(original[0]!))
    for (const element of elements)
        await expect(element).toHaveCSS('font-size', enlarged)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(await Promise.all(elements.map(fontSize))).toEqual(original)
})

test('only the end button returns to the toolbar when no reading anchor exists', async ({
    page,
}) => {
    await page.goto(codePath)
    const toggle = page.getByRole('button', { name: '본문 집중', exact: true })
    // A large gap keeps every probe away from a text block.
    await page.addStyleTag({
        content: 'article.mdx-wrapper > p:first-of-type { margin-top: 400vh; }',
    })
    const paragraph = page.locator('article.mdx-wrapper > p').first()
    for (const action of ['escape', 'toggle', 'end']) {
        await toggle.click()
        await expect(toggle).toHaveAttribute('aria-pressed', 'true')
        await paragraph.evaluate((p) => {
            window.scrollBy({
                top: p.getBoundingClientRect().top - 2 * innerHeight,
                behavior: 'instant',
            })
        })
        const midpoint = () =>
            page.evaluate(
                () =>
                    document.elementFromPoint(innerWidth / 2, innerHeight / 2)
                        ?.tagName
            )
        expect(await midpoint()).toBe('ARTICLE')
        if (action === 'escape') await page.keyboard.press('Escape')
        else if (action === 'toggle') await toggle.click()
        else await page.getByRole('button', { name: '본문 집중 종료' }).click()
        await expect(toggle).toHaveAttribute('aria-pressed', 'false')
        if (action === 'end') {
            await expect(toggle).toBeFocused()
            await expect(toggle).toBeInViewport()
        } else {
            await expect(toggle).not.toBeInViewport()
            await expect(page.getByRole('main')).toBeFocused()
            expect(await midpoint()).toBe('ARTICLE')
        }
    }
})

async function centerText(container: Locator, word: string) {
    const range = await container.evaluateHandle((root, word) => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        while (walker.nextNode()) {
            const node = walker.currentNode
            const index = node.textContent?.indexOf(word) ?? -1
            if (index === -1) continue
            const text = document.createRange()
            text.setStart(node, index)
            text.setEnd(node, index + word.length)
            window.scrollBy({
                top: text.getBoundingClientRect().top - innerHeight / 2,
                behavior: 'instant',
            })
            return text
        }
        throw Error('Missing reference text')
    }, word)
    return () =>
        range.evaluate((text) => {
            const lineHeight = parseFloat(
                getComputedStyle(text.startContainer.parentElement!).lineHeight
            )
            return (
                Math.abs(text.getBoundingClientRect().top - innerHeight / 2) /
                lineHeight
            )
        })
}

test('mid-article text stays in view through resizing, spacing and Escape', async ({
    page,
}) => {
    await page.goto(codePath)
    await page.getByRole('button', { name: '본문 집중', exact: true }).click()
    await page.evaluate(() => document.fonts.ready)
    const paragraph = page.locator('article.mdx-wrapper p').nth(9)
    const offset = await centerText(paragraph, 'keyboard')
    const settings = page.locator('.article-reader-settings summary')
    await settings.click()
    await page.getByText('150%', { exact: true }).click()
    await expect(page.getByRole('radio', { name: '150%' })).toBeChecked()
    await expect.poll(offset).toBeLessThan(2)
    await page.getByText('더 넓게', { exact: true }).click()
    await expect.poll(offset).toBeLessThan(2)
    await page.keyboard.press('Escape')
    await expect(settings).toBeFocused()
    await expect(page.getByRole('main')).toHaveAttribute(
        'data-reading-mode',
        'on'
    )
    await page.keyboard.press('Escape')
    await expect(paragraph).toBeFocused()
    await expect.poll(offset).toBeLessThan(2)
})

test('the next paragraph stays put when the reading line is in a margin', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 650 })
    await page.goto('/en' + codePath.slice(3))
    await page.getByRole('button', { name: 'Focus mode', exact: true }).click()
    await page.evaluate(() => document.fonts.ready)
    const paragraph = page.locator('article.mdx-wrapper p').nth(8)
    const inGap = await paragraph.evaluate((p) => {
        window.scrollBy({
            top: p.getBoundingClientRect().top - innerHeight / 2 - 7,
            behavior: 'instant',
        })
        return document.elementFromPoint(innerWidth / 2, innerHeight / 2)
            ?.tagName
    })
    expect(inGap).toBe('ARTICLE')
    const settings = page.locator('.article-reader-settings summary')
    await settings.click()
    await page.getByText('150%', { exact: true }).click()
    await expect(page.getByRole('radio', { name: '150%' })).toBeChecked()
    await page.keyboard.press('Escape')
    await expect
        .poll(() =>
            paragraph.evaluate((p) =>
                Math.abs(p.getBoundingClientRect().top - innerHeight / 2)
            )
        )
        .toBeLessThan(20)
    await page.evaluate(() => {
        document.documentElement.style.fontSize = '24px'
    })
    const bar = page.locator('.article-reader-toolbar')
    await expect
        .poll(() => bar.evaluate((el) => el.getBoundingClientRect().height))
        .toBeLessThan(120)
    await settings.click()
    await expect(
        page.getByRole('checkbox', { name: 'Wrap long code lines' })
    ).toBeVisible()
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth
        )
    ).toBe(0)
})

test('focus contents supports keyboard navigation without obscuring the chosen heading', async ({
    page,
}) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(codePath)
    const toggle = page.getByRole('button', { name: '본문 집중', exact: true })
    await toggle.click()
    const toc = page.locator('.article-reader-toc')
    const summary = toc.locator('summary')
    await summary.focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Escape')
    await expect(summary).toBeFocused()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Space')
    const link = toc.getByRole('link', { name: 'Fixture ending' })
    const href = await link.getAttribute('href')
    await link.focus()
    await page.keyboard.press('Enter')
    const heading = page.getByRole('heading', { name: 'Fixture ending' })
    await expect(heading).toBeFocused()
    await expect(heading).toBeInViewport()
    await expect(link).toBeHidden()
    expect(new URL(page.url()).hash).toBe(href)
    await expect(toc.locator('summary')).toContainText('Fixture ending')
    const bar = await page.locator('.article-reader-toolbar').boundingBox()
    expect((await heading.boundingBox())!.y).toBeGreaterThanOrEqual(
        bar!.y + bar!.height
    )
})

test('enlarged code retains its line, diff markup and original clipboard text', async ({
    page,
}) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator.clipboard, 'writeText', {
            value: async (text: string) => {
                document.body.dataset.copiedCode = text
            },
        })
    })
    await page.setViewportSize({ width: 320, height: 650 })
    await page.goto(codePath)
    await page.getByRole('button', { name: '본문 집중', exact: true }).click()
    const full = page.locator('article .mdx-code-disclosure')
    await full.locator('summary').click()
    const code = full.locator('pre code')
    const initialFont = await code.evaluate((el) =>
        parseFloat(getComputedStyle(el).fontSize)
    )
    await page.evaluate(() => document.fonts.ready)
    const offset = await centerText(code, 'example14')
    const settings = page.locator('.article-reader-settings summary')
    await settings.click()
    await page.getByText('200%', { exact: true }).click()
    await expect.poll(offset).toBeLessThan(2)
    expect(
        await code.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    ).toBeCloseTo(initialFont * 2)
    const diff = page
        .locator('.mdx-code-frame')
        .filter({ has: page.locator('.mdx-code-diff-line--added') })
    const original = await diff.locator('pre code').textContent()
    const wrap = diff.getByRole('button', { name: '줄바꿈', exact: true })
    await expect(wrap).toBeVisible()
    await page.getByRole('checkbox', { name: '긴 코드 줄바꿈' }).check()
    await expect(wrap).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(diff.locator('.mdx-code-diff-line--removed')).toBeVisible()
    await expect(diff.locator('pre code')).toHaveCSS('white-space', 'pre-wrap')
    expect(
        await diff
            .locator('pre')
            .evaluate((el) => el.scrollWidth - el.clientWidth)
    ).toBeLessThanOrEqual(1)
    await diff.getByRole('button', { name: '코드 복사' }).click()
    await expect(page.locator('body')).toHaveAttribute(
        'data-copied-code',
        original!
    )
    await settings.click()
    await page.getByRole('checkbox', { name: '긴 코드 줄바꿈' }).uncheck()
    await expect(wrap).toHaveAttribute('aria-pressed', 'false')
    await page.keyboard.press('Escape')
    await wrap.click()
    await expect(diff.locator('pre code')).toHaveCSS('white-space', 'pre-wrap')
    await settings.click()
    await expect(
        page.getByRole('checkbox', { name: '긴 코드 줄바꿈' })
    ).not.toBeChecked()
    expect(
        await page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth
        )
    ).toBe(0)
})
