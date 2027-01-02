import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { expect, test } from '@playwright/test'
import { normalizeRemoteArticleHtml } from '../widgets/article-detail/model/normalize-remote-article-html'

const code =
    Array.from(
        { length: 28 },
        (_, i) =>
            `const value${i} = ${i}; // ${i === 0 ? 'x'.repeat(240) : '코드'}`
    ).join('\n') + '\n'
const remoteHtml = normalizeRemoteArticleHtml(
    `<pre><code class="language-ts">${code}</code></pre>`
).content
let bundle: string
let css: string

test.beforeAll(async () => {
    const output = await build({
        entryPoints: [fileURLToPath(new URL('./fixture.tsx', import.meta.url))],
        bundle: true,
        write: false,
        platform: 'browser',
        format: 'iife',
        jsx: 'automatic',
        define: { 'process.env.NODE_ENV': '"test"' },
    })
    bundle = output.outputFiles![0]!.text
    css = await readFile(new URL('../app/css/mdx.css', import.meta.url), 'utf8')
})

for (const locale of ['ko', 'en']) {
    for (const dark of [false, true]) {
        test(`${locale} ${dark ? 'dark' : 'light'}: local, remote and Shiki fold and copy whole code`, async ({
            page,
        }) => {
            const errors: string[] = []
            page.on('pageerror', (error) => errors.push(error.message))
            await page.setContent(
                `<html lang="${locale}" class="${dark ? 'dark' : ''}"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}:root{--primary:#ff7012;--primary-fixed:#ffb88c;--hf-bg-deep:#171717;--font-mono:monospace;--font-display:sans-serif;--radius-xl:16px;--hf-accent-cold:#8ed0db;--hf-accent-warm:#f9b883}body{margin:16px;background:${dark ? '#111' : '#fff'}}.mdx-wrapper{max-width:900px;margin:auto;min-width:0}${css}</style></head><body><div id="fixture"></div></body></html>`
            )
            await page.evaluate(
                (config) => {
                    window.codeFixture = config
                    Object.defineProperty(navigator, 'clipboard', {
                        configurable: true,
                        value: {
                            writeText: async (value: string) => {
                                if (window.codeCopyFails) {
                                    throw new DOMException(
                                        'Clipboard denied',
                                        'NotAllowedError'
                                    )
                                }
                                window.copiedCode = value
                            },
                        },
                    })
                },
                { code, remoteHtml }
            )
            await page.addScriptTag({ content: bundle })
            expect(await page.evaluate(() => window.innerWidth)).toBe(
                page.viewportSize()!.width
            )

            for (const source of ['local', 'shiki', 'remote']) {
                const frame = page
                    .getByTestId(source)
                    .locator('.mdx-code-frame')
                const details = frame.locator('details')
                const summary = details.locator('summary')
                await expect(summary).toHaveText(
                    locale === 'ko'
                        ? /전체 코드 보기\s*10 \/ 28줄/
                        : /Show full code\s*10 \/ 28 lines/,
                    { useInnerText: true }
                )
                await expect(frame.locator('.mdx-code-preview')).toBeVisible()
                await expect(details.locator('pre')).toBeHidden()
                await expect(details).toHaveCSS('padding-top', '0px')
                await expect(details).toHaveCSS('margin-top', '0px')
                await expect(
                    frame.locator('.mdx-code-disclosure__language')
                ).toHaveCSS('font-size', '10px')
                await expect(
                    frame.locator('.mdx-code-preview code')
                ).not.toContainText('value27')
                if (source === 'remote' && locale === 'ko') {
                    await frame.screenshot({
                        path: test.info().outputPath('collapsed-code.png'),
                    })
                }
                await frame
                    .getByRole('button', {
                        name: locale === 'en' ? 'Copy code' : '코드 복사',
                        exact: true,
                    })
                    .click()
                // Remote HTML already trims outer whitespace during sanitization.
                const expectedCode = source === 'remote' ? code.trim() : code
                expect(
                    await page.evaluate(() => window.copiedCode),
                    `${source}: copy must include all lines, not just the preview`
                ).toBe(expectedCode)
                expect(await details.locator('code').textContent()).toBe(
                    expectedCode
                )
                const copyButton = frame.locator('.mdx-code-copy-button')
                await expect(copyButton).toHaveAttribute(
                    'data-copy-state',
                    'copied'
                )
                await expect(copyButton).toHaveAccessibleName(
                    locale === 'en' ? 'Code copied' : '코드가 복사되었습니다'
                )
                await expect(copyButton).toContainText(
                    locale === 'en' ? 'Copied' : '복사됨'
                )
                expect(
                    (await copyButton.boundingBox())!.height
                ).toBeGreaterThanOrEqual(44)
                expect(
                    (await summary.boundingBox())!.height
                ).toBeGreaterThanOrEqual(44)
                await page.evaluate(() => {
                    window.codeCopyFails = true
                })
                await copyButton.click()
                await expect(copyButton).toHaveAttribute(
                    'data-copy-state',
                    'error'
                )
                await expect(copyButton).toHaveAccessibleName(
                    locale === 'en'
                        ? 'Failed to copy code'
                        : '코드 복사에 실패했습니다'
                )
                await expect(copyButton).toContainText(
                    locale === 'en' ? 'Copy failed' : '복사 실패'
                )
                await expect(copyButton).toHaveAttribute(
                    'data-copy-state',
                    'idle',
                    { timeout: 4000 }
                )
                await expect(copyButton).toHaveAccessibleName(
                    locale === 'en' ? 'Copy code' : '코드 복사'
                )
                await page.evaluate(() => {
                    window.codeCopyFails = false
                })
                await summary.focus()
                await page.keyboard.press('Enter')
                await expect(details).toHaveAttribute('open', '')
                await expect(details.locator('pre')).toBeVisible()
                await expect(details.locator('pre')).toHaveCSS(
                    'margin-top',
                    '0px'
                )
                await expect(details.locator('pre')).toHaveCSS(
                    'border-top-width',
                    '0px'
                )
                await expect(details.locator('pre')).toHaveCSS(
                    'font-size',
                    '14px'
                )
                await expect(frame.locator('.mdx-code-preview')).toBeHidden()
                await expect(summary).toHaveText(
                    locale === 'ko'
                        ? /코드 접기\s*28줄/
                        : /Collapse code\s*28 lines/,
                    { useInnerText: true }
                )
                await page.keyboard.press('Space')
                await expect(details).not.toHaveAttribute('open', '')
                await expect(summary).toBeFocused()
                await summary.click()
                await expect(details).toHaveAttribute('open', '')
                await summary.click()
                await expect(details).not.toHaveAttribute('open', '')
                await page.emulateMedia({ reducedMotion: 'reduce' })
                await expect(summary).toHaveCSS('transition-duration', '0s')
                await expect(copyButton).toHaveCSS('transition-duration', '0s')
                await page.emulateMedia({ reducedMotion: 'no-preference' })
            }
            expect(
                await page.evaluate(
                    () =>
                        document.documentElement.scrollWidth <=
                        window.innerWidth
                )
            ).toBe(true)
            expect(errors).toEqual([])
        })
    }
}

test('repeated copy keeps the existing MDX and remote feedback timing', async ({
    page,
}) => {
    await page.setContent(
        '<html lang="en"><body><div id="fixture"></div></body></html>'
    )
    const time = new Date('2026-01-01T00:00:00Z')
    await page.clock.install({ time })
    await page.clock.pauseAt(new Date(time.getTime() + 1000))
    await page.evaluate(
        (config) => {
            window.codeFixture = config
            Object.defineProperty(navigator, 'clipboard', {
                configurable: true,
                value: { writeText: async () => {} },
            })
        },
        { code, remoteHtml }
    )
    await page.addScriptTag({ content: bundle })

    const local = page.getByTestId('local').locator('.mdx-code-copy-button')
    const remote = page.getByTestId('remote').locator('.mdx-code-copy-button')
    await local.dispatchEvent('click')
    await remote.dispatchEvent('click')
    await expect(local).toHaveAttribute('data-copy-state', 'copied')
    await expect(remote).toHaveAttribute('data-copy-state', 'copied')

    await page.clock.runFor(1000)
    await local.dispatchEvent('click')
    await remote.dispatchEvent('click')
    await page.clock.runFor(650)
    await expect(local).toHaveAttribute('data-copy-state', 'idle')
    await expect(remote).toHaveAttribute('data-copy-state', 'copied')

    await page.clock.runFor(1000)
    await expect(remote).toHaveAttribute('data-copy-state', 'idle')
})

test('wrap follows the visible code on expand and resize, independently per block', async ({
    page,
}) => {
    const sample = [...Array(21).fill('short'), 'x'.repeat(64)].join('\n')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.setContent(
        `<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}:root{--font-mono:monospace;--primary:#ff7012}body{margin:16px}${css}</style></head><body><div id="fixture"></div></body></html>`
    )
    await page.evaluate(
        (data) => {
            window.codeFixture = data
        },
        {
            code: sample,
            remoteHtml: normalizeRemoteArticleHtml(
                `<pre><code>${sample}</code></pre>`
            ).content,
        }
    )
    await page.addScriptTag({ content: bundle })
    for (const source of ['local', 'shiki', 'remote']) {
        const frame = page.getByTestId(source)
        const summary = frame.locator('summary')
        const pre = frame.locator('details pre')
        const button = frame.getByRole('button', { name: 'Wrap', exact: true })
        await expect(summary).toBeVisible()
        await expect(button).toBeHidden()
        await summary.click()
        await expect(button).toBeVisible()
        await page.setViewportSize({ width: 1200, height: 844 })
        await expect(button).toBeHidden()
        await page.setViewportSize({ width: 390, height: 844 })
        await expect(button).toHaveAttribute('aria-pressed', 'false')
        await button.focus()
        await page.keyboard.press('Space')
        await expect(button).toBeFocused()
        await expect(button).toHaveAttribute('aria-pressed', 'true')
        await expect(pre.locator('code')).toHaveCSS('white-space', 'pre-wrap')
        expect(
            await pre.evaluate((el) => el.scrollWidth - el.clientWidth)
        ).toBeLessThanOrEqual(1)
        await expect(
            page.locator('.mdx-code-frame[data-wrap-code]')
        ).toHaveCount(1)
        await page.keyboard.press('Tab')
        await expect(frame.locator('.mdx-code-copy-button')).toBeFocused()
        await page.keyboard.press('Shift+Tab')
        await expect(button).toBeFocused()
        await page.keyboard.press('Enter')
        await expect(button).toHaveAttribute('aria-pressed', 'false')
        expect(await pre.evaluate((el) => el.scrollWidth)).toBeGreaterThan(390)
        await summary.click()
        await expect(button).toBeHidden()
    }
})

test('late clipboard completion does not update a detached remote button', async ({
    page,
}) => {
    await page.setContent(
        '<html lang="en"><body><div id="fixture"></div></body></html>'
    )
    await page.evaluate(
        (config) => {
            window.codeFixture = config
            Object.defineProperty(navigator, 'clipboard', {
                configurable: true,
                value: {
                    writeText: () =>
                        new Promise<void>((resolve) => {
                            window.finishCodeCopy = resolve
                        }),
                },
            })
        },
        { code, remoteHtml }
    )
    await page.addScriptTag({ content: bundle })

    const remote = page.getByTestId('remote').locator('.mdx-code-copy-button')
    const state = await remote.evaluate(async (button: HTMLButtonElement) => {
        button.click()
        if (!window.finishCodeCopy) throw new Error('Clipboard was not called')
        window.unmountCodeFixture()
        window.finishCodeCopy()
        await new Promise((resolve) => setTimeout(resolve, 0))
        return {
            attached: button.isConnected,
            status: button.dataset.copyState,
        }
    })

    expect(state).toEqual({ attached: false, status: 'idle' })
    await expect(remote).toHaveCount(0)
})

test('native disclosure still works with JavaScript disabled', async ({
    browser,
    page,
}) => {
    // Use the same server-output contract without the copy enhancer or React runtime.
    const context = await browser.newContext({
        javaScriptEnabled: false,
        viewport: page.viewportSize()!,
    })
    const native = await context.newPage()
    try {
        await native.setContent(
            `<html lang="ko"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}:root{--primary:#ff7012;--hf-bg-deep:#171717;--font-mono:monospace}body{margin:16px}${css}</style></head><body><div class="mdx-wrapper">${remoteHtml}</div></body></html>`
        )
        const details = native.locator('details')
        await expect(details.locator('pre')).toBeHidden()
        await details.locator('summary').click()
        await expect(details.locator('pre')).toBeVisible()
    } finally {
        await context.close()
    }
})

for (const scale of [1.25, 1.5, 2]) {
    test(`320px English footer keeps separate metadata at ${scale * 100}% root text`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 320, height: 900 })
        await page.setContent(
            `<html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}:root{font-size:${16 * scale}px;--hf-bg-deep:#171717;--font-mono:monospace;--font-display:sans-serif}body{margin:16px}${css}</style></head><body><div class="mdx-wrapper">${remoteHtml}</div></body></html>`
        )
        const details = page.locator('details')
        for (const open of [false, true]) {
            if (open) await details.locator('summary').click()
            await expect(details.locator('pre')).toBeVisible({ visible: open })
            await expect(page.locator('.mdx-code-preview')).toBeVisible({
                visible: !open,
            })
            const layout = await details.locator('summary').evaluate((el) => {
                const label = el
                    .querySelector('[data-code-locale="en"]')!
                    .getBoundingClientRect()
                const count = el
                    .querySelector('[data-code-locale="en"] small')!
                    .getBoundingClientRect()
                const language = el
                    .querySelector('.mdx-code-disclosure__language')!
                    .getBoundingClientRect()
                const summary = el.getBoundingClientRect()
                return {
                    separate:
                        label.right <= language.left &&
                        count.right <= language.left,
                    contained:
                        language.right <= summary.right &&
                        label.bottom <= summary.bottom,
                    overflow: document.documentElement.scrollWidth > innerWidth,
                }
            })
            expect(layout).toEqual({
                separate: true,
                contained: true,
                overflow: false,
            })
        }
    })
}
