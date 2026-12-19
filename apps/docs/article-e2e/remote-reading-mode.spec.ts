import { expect, test } from '@playwright/test'

const path = '/ko/docs/web/article-e2e-remote'

test('only the app toolbar sticks when article classes match reader controls', async ({
    page,
}) => {
    await page.goto(path)
    const toolbar = page.locator('main > .article-reader-toolbar')
    const toggle = toolbar.getByRole('button', {
        name: '본문 집중',
        exact: true,
    })
    const copy = page.locator(
        'article.mdx-wrapper [data-topic="reader-collision"]'
    )
    await expect(copy).toHaveClass('article-reader-toolbar')
    await expect(toolbar).toHaveCSS('display', 'flex')
    await expect(toolbar).not.toHaveCSS('position', 'sticky')
    await toggle.click()
    await expect(toolbar).toHaveCSS('position', 'sticky')
    await expect(toolbar).toHaveCSS('top', '0px')
    await expect(page.locator('main > button.article-reader-toggle')).toHaveCSS(
        'display',
        'inline-flex'
    )
    await expect(copy).toHaveCSS('position', 'static')
    await expect(copy).toHaveCSS('z-index', 'auto')
    await expect(copy.locator('.article-reader-panel')).toHaveCSS(
        'position',
        'static'
    )
    await expect(copy.locator('.article-reader-toggle')).not.toHaveCSS(
        'display',
        'inline-flex'
    )
    await page.keyboard.press('Escape')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(toolbar).not.toHaveCSS('position', 'sticky')
    await expect(copy).not.toHaveCSS('display', 'flex')
})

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

for (const layout of ['full', 'narrow'] as const) {
    test(`Escape keeps the same point of a tall image without a text anchor (${layout})`, async ({
        page,
    }, testInfo) => {
        // At this breakpoint the sidebar changes the image width on exit.
        if (testInfo.project.name === 'article-desktop') {
            await page.setViewportSize({ width: 1024, height: 844 })
        }
        await page.goto(path)
        const container = page.locator('div[data-topic="fixture"]')
        await expect(container).toBeVisible()
        const toggle = page.getByRole('button', {
            name: '본문 집중',
            exact: true,
        })
        await toggle.click()
        await expect(toggle).toHaveAttribute('aria-pressed', 'true')

        // Use a decoded image without changing the shared remote fixture or making a request.
        await container.evaluate(async (div, layout) => {
            if (layout === 'narrow') div.style.width = '35%'
            const image = new Image()
            image.alt = 'Tall diagram'
            image.src =
                'data:image/svg+xml,' +
                encodeURIComponent(
                    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="12000"><rect width="100%" height="100%" fill="blue"/></svg>'
                )
            await image.decode()
            div.append(image)
            const rect = image.getBoundingClientRect()
            window.scrollBy({
                top: rect.top + rect.height * 0.6 - innerHeight / 2,
                behavior: 'instant',
            })
        }, layout)
        const image = container.locator(':scope > img')
        const position = () =>
            image.evaluate((element) => {
                const rect = element.getBoundingClientRect()
                const y = innerHeight / 2
                const article = element
                    .closest('[data-offline-content]')!
                    .getBoundingClientRect()
                return {
                    offCenter: rect.right < article.left + article.width / 2,
                    centered:
                        document.elementFromPoint(
                            rect.left + rect.width / 2,
                            y
                        ) === element,
                    height: rect.height,
                    fraction: (y - rect.top) / rect.height,
                }
            })
        const before = await position()
        expect(before.offCenter).toBe(layout === 'narrow')
        expect(before.centered).toBe(true)
        expect(before.fraction).toBeCloseTo(0.6, 3)
        await page.keyboard.press('Escape')
        await expect(toggle).toHaveAttribute('aria-pressed', 'false')
        await expect(toggle).not.toBeInViewport()
        await expect(page.getByRole('main')).toBeFocused()
        const after = await position()
        expect(after.offCenter).toBe(layout === 'narrow')
        expect(after.centered).toBe(true)
        if (testInfo.project.name === 'article-desktop') {
            expect(after.height).toBeLessThan(before.height)
        }
        const drift = Math.abs(after.fraction - before.fraction) * after.height
        expect(drift).toBeLessThanOrEqual(2)
    })
}

test('Escape keeps the visible text line in a div without a paragraph', async ({
    page,
}) => {
    await page.goto(path)
    const container = page.locator('div[data-topic="fixture"]')
    await expect(container).toBeVisible()
    const toggle = page.getByRole('button', { name: '본문 집중', exact: true })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    const point = await container.evaluateHandle((div) => {
        const span = document.createElement('span')
        span.textContent = 'A line of plain text in a remote article. '.repeat(
            350
        )
        div.append(span)
        span.scrollIntoView({ block: 'center', behavior: 'instant' })
        const rect = div.getBoundingClientRect()
        const caret = document.caretPositionFromPoint(
            rect.left + rect.width / 2,
            innerHeight / 2
        )
        if (!caret || caret.offsetNode !== span.firstChild)
            throw new Error('Expected the text under the midpoint')
        const range = document.createRange()
        range.setStart(caret.offsetNode, caret.offset)
        range.collapse(true)
        return range
    })
    const top = () =>
        point.evaluate((range) => range.getBoundingClientRect().top)
    const before = await top()
    expect(before).toBeGreaterThan(0)
    await page.keyboard.press('Escape')
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await expect(toggle).not.toBeInViewport()
    await expect(page.getByRole('main')).toBeFocused()
    expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(2)
    await point.dispose()
})

for (const neighbor of ['image', 'paragraph'] as const) {
    test(`A midpoint character takes priority over a nearby ${neighbor}`, async ({
        page,
    }) => {
        await page.goto(path)
        const container = page.locator('div[data-topic="fixture"]')
        await expect(container).toBeVisible()
        await page
            .getByRole('button', { name: '본문 집중', exact: true })
            .click()
        const settings = page.locator('.article-reader-settings summary')
        await expect(settings).toBeVisible()
        const point = await container.evaluateHandle(async (div, neighbor) => {
            await document.fonts.ready
            const row = document.createElement('div')
            const text = document.createElement('span')
            text.textContent = 'Reading line '.repeat(10)
            text.style.whiteSpace = 'nowrap'
            text.style.display = 'block'
            text.style.overflow = 'hidden'
            const block = document.createElement('div')
            const lead = document.createElement('div')
            lead.innerText = 'Line\n'.repeat(40)
            block.append(lead, text)
            if (neighbor === 'image') {
                row.style.cssText =
                    'display:grid; grid-template-columns:25% minmax(0,1fr)'
                const img = new Image()
                img.src =
                    'data:image/svg+xml,' +
                    encodeURIComponent(
                        '<svg xmlns="http://www.w3.org/2000/svg" width="60" height="2600"/>'
                    )
                await img.decode()
                row.append(img)
            } else {
                const p = document.createElement('p')
                p.style.margin = '0'
                p.textContent = 'Next paragraph'
                block.append(p)
            }
            row.append(block)
            div.append(row)
            const tail = document.createElement('div')
            tail.style.height = '150vh'
            div.append(tail)
            const rect = text.getBoundingClientRect()
            window.scrollBy({
                top: rect.top + rect.height / 2 - innerHeight / 2,
                behavior: 'instant',
            })
            const bounds = div.getBoundingClientRect()
            const x = bounds.left + bounds.width / 2
            const y = innerHeight / 2
            const other = row.querySelector(neighbor === 'image' ? 'img' : 'p')!
            const otherRect = other.getBoundingClientRect()
            if (
                neighbor === 'image'
                    ? document.elementFromPoint(
                          otherRect.left + otherRect.width / 2,
                          y
                      ) !== other
                    : document.elementFromPoint(x, y + 28) !== other
            )
                throw Error('Expected the competing anchor')
            const caret = document.caretPositionFromPoint(x, y)
            if (!caret || caret.offsetNode !== text.firstChild)
                throw Error('Expected a midpoint character')
            const range = document.createRange()
            range.setStart(caret.offsetNode, caret.offset)
            range.collapse(true)
            return range
        }, neighbor)
        const top = () => point.evaluate((r) => r.getBoundingClientRect().top)
        const before = await top()
        await settings.click()
        await page.getByText('더 넓게', { exact: true }).click()
        await expect(page.getByRole('main')).toHaveAttribute(
            'data-reading-spacing',
            'wide'
        )
        expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(2)
        await point.dispose()
    })
}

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
