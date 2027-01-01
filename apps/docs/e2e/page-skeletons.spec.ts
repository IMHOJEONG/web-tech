import { expect, test } from './helpers/skeleton-diagnostic'
import type { Locator } from '@playwright/test'
import { openSkeletonSnapshot } from './helpers/skeleton-snapshot'
import { performanceStep } from './helpers/performance-step'
import { expectSettledMainLandmark } from './helpers/main-landmark'

async function expectLanguageSpace(pending: Locator, reserved: boolean) {
    const slot = pending.getByTestId('article-language-placeholder')
    await expect(slot).toHaveCount(reserved ? 1 : 0)
    if (!reserved) return
    await expect(slot).toHaveAttribute('aria-hidden', 'true')
    await expect(slot).toHaveCSS('visibility', 'hidden')
    expect(
        await slot.evaluate((el) => el.getBoundingClientRect().height)
    ).toBeGreaterThan(0)
}

const screens = [
    {
        path: '/docs',
        kind: 'docs',
        ready: '[data-testid="docs-index-results"]',
        anchor: '[data-skeleton-anchor="docs-results"]',
    },
    {
        path: '/docs?q=stream&tag=nodejs',
        kind: 'docs',
        ready: '[data-testid="docs-index-results"]',
        anchor: '[data-skeleton-anchor="docs-results"]',
    },
    {
        path: '/docs?section=web&sort=title&tag=react&collection=react-boundaries',
        width: 320,
        kind: 'docs',
        ready: '[data-testid="docs-index-results"]',
        anchor: '[data-skeleton-anchor="docs-results"]',
    },
    {
        path: '/feed',
        kind: 'feed',
        ready: '[data-testid="feed-lead-story"] > div > a',
        anchor: '[data-skeleton-anchor="preview-card"]',
    },
    {
        path: '/web',
        kind: 'web',
        ready: '[data-hub-header]',
        anchor: '[data-hub-header]',
    },
    {
        path: '/mobile',
        kind: 'mobile',
        ready: '[data-hub-header]',
        anchor: '[data-hub-header]',
    },
    {
        path: '/ui-ux',
        kind: 'ui-ux',
        ready: '[data-testid="uiux-featured-articles"]',
        anchor: '[data-skeleton-anchor="preview-card"]',
    },
    {
        path: '/category',
        kind: 'category-index',
        ready: 'main > div > section:nth-child(2)',
        anchor: '[data-skeleton-anchor="category-results"]',
    },
    {
        path: '/category/fe',
        kind: 'category-main',
        ready: 'main > div > section:nth-child(2)',
        anchor: '[data-skeleton-anchor="category-results"]',
    },
    {
        path: '/category/fe/react',
        kind: 'category-sub',
        ready: 'main > div > section:nth-child(2)',
        anchor: '[data-skeleton-anchor="category-results"]',
    },
    {
        path: '/docs/web/javascript-event-loop-runtime',
        kind: 'article',
        ready: 'main',
        anchor: '[data-skeleton-anchor="article-body"]',
    },
] as const

for (const theme of ['light', 'dark'] as const) {
    for (const screen of screens) {
        test(`${theme} ${screen.path}: domain skeleton preserves page geometry`, async ({
            page,
        }, testInfo) => {
            const locale =
                testInfo.project.name === 'chromium-tablet' ? 'en' : 'ko'
            const path = `/${locale}${screen.path}`
            const errors: string[] = []
            page.on('pageerror', (error) => errors.push(error.message))
            if ('width' in screen)
                await page.setViewportSize({ width: screen.width, height: 844 })
            await page.emulateMedia({
                reducedMotion: 'reduce',
                colorScheme: theme,
            })
            await page.addInitScript(
                (value) => localStorage.setItem('theme', value),
                theme
            )
            const response = await performanceStep('server-html', () =>
                page.request.get(path)
            )
            expect(response.ok()).toBe(true)
            const html = await response.text()
            expect(
                html.includes(`data-page-pending="${screen.kind}"`),
                `server emits ${screen.kind}`
            ).toBe(true)
            await performanceStep('navigation', () => page.goto(path))
            const main = await expectSettledMainLandmark(page)
            await expect(page.locator(screen.ready).first()).toBeVisible()
            // The theme script can run after streamed content becomes visible.
            if (theme === 'dark') {
                await expect(page.locator('html')).toHaveClass(/\bdark\b/)
            } else {
                await expect(page.locator('html')).not.toHaveClass(/\bdark\b/)
            }
            await performanceStep('fonts', () =>
                page.evaluate(() => document.fonts.ready)
            )
            const before = await performanceStep('geometry', () =>
                main.evaluate((el) => {
                    const box = el.getBoundingClientRect()
                    return {
                        left: box.left,
                        width: box.width,
                        top: box.top,
                        titleTop: el
                            .querySelector('h1')
                            ?.getBoundingClientRect().top,
                    }
                })
            )
            const readyAnchor = await page
                .locator(screen.ready)
                .first()
                .evaluate((el) => el.getBoundingClientRect().top)
            const frozen = await openSkeletonSnapshot(
                page,
                html,
                screen.kind,
                theme
            )
            frozen.on('pageerror', (error) => errors.push(error.message))
            try {
                const pending = frozen.locator(
                    `[data-page-pending="${screen.kind}"]`
                )
                await expect(pending).toBeVisible()
                await expect(pending).toHaveAttribute('aria-busy', 'true')
                await expectLanguageSpace(
                    pending,
                    locale === 'en' &&
                        screen.kind !== 'category-index' &&
                        screen.kind !== 'category-main'
                )
                await expect(
                    pending.locator(':scope > [role="status"]')
                ).toHaveCount(1)
                await expect(
                    pending.locator(':scope > [role="status"]')
                ).not.toHaveText('')
                const geometry =
                    screen.kind === 'article'
                        ? pending.locator(
                              '[data-skeleton-anchor="article-body"]'
                          )
                        : pending
                const after = await performanceStep('geometry', () =>
                    geometry.evaluate((el) => {
                        const box = el.getBoundingClientRect()
                        return {
                            left: box.left,
                            width: box.width,
                            top: box.top,
                            titleTop: el
                                .querySelector('h1')
                                ?.getBoundingClientRect().top,
                            pageWidth: document.documentElement.scrollWidth,
                            viewport: innerWidth,
                            animations: Array.from(
                                el.querySelectorAll('*')
                            ).filter(
                                (node) =>
                                    getComputedStyle(node).animationName !==
                                    'none'
                            ).length,
                        }
                    })
                )
                expect(after.pageWidth).toBeLessThanOrEqual(after.viewport + 1)
                expect(after.animations).toBe(0)
                expect(Math.abs(after.left - before.left)).toBeLessThanOrEqual(
                    1
                )
                expect(
                    Math.abs(after.width - before.width)
                ).toBeLessThanOrEqual(1)
                if (
                    after.titleTop !== undefined &&
                    before.titleTop !== undefined
                ) {
                    expect(
                        Math.abs((after.titleTop ?? 0) - before.titleTop)
                    ).toBeLessThanOrEqual(1)
                }
                const pendingAnchor = await pending
                    .locator(screen.anchor)
                    .first()
                    .evaluate((el) => el.getBoundingClientRect().top)
                const delta = Math.round(pendingAnchor - readyAnchor)
                if (
                    screen.kind === 'docs' ||
                    screen.kind === 'feed' ||
                    screen.kind === 'ui-ux' ||
                    screen.kind === 'category-index' ||
                    screen.kind === 'category-main'
                )
                    expect(Math.abs(delta)).toBeLessThanOrEqual(2)
                if (screen.kind === 'docs') {
                    const results = page.getByTestId('docs-index-results')
                    const cards = results.locator('[data-docs-index-card]')
                    if ((await cards.count()) === 0) {
                        await expect(
                            results.getByRole('heading', {
                                level: 3,
                                name:
                                    locale === 'ko'
                                        ? '조건에 맞는 문서가 없어요'
                                        : 'No documents match these filters',
                                exact: true,
                            })
                        ).toBeVisible()
                        await expect(results.locator('article')).toHaveCount(0)
                    } else {
                        const cardSpacing = await cards
                            .first()
                            .evaluate((el) => {
                                const style = getComputedStyle(el)
                                return [style.paddingTop, style.paddingBottom]
                            })
                        const skeletonSpacing = await pending
                            .locator('[data-skeleton-anchor="docs-card"]')
                            .first()
                            .evaluate((el) => {
                                const style = getComputedStyle(el)
                                return [style.paddingTop, style.paddingBottom]
                            })
                        expect(skeletonSpacing).toEqual(cardSpacing)
                    }
                }
                expect(errors).toEqual([])
                await testInfo.attach('skeleton-layout', {
                    body: JSON.stringify(
                        {
                            path,
                            project: testInfo.project.name,
                            theme,
                            before,
                            after,
                            readyAnchor,
                            pendingAnchor,
                            delta,
                            errors,
                        },
                        null,
                        2
                    ),
                    contentType: 'application/json',
                })
                if (
                    screen.kind === 'docs' ||
                    screen.kind === 'feed' ||
                    screen.kind === 'ui-ux'
                )
                    await performanceStep('screenshot', () =>
                        frozen.screenshot({
                            path: testInfo.outputPath('pending.png'),
                            caret: 'initial',
                        })
                    )
            } finally {
                await frozen.close()
            }
        })
    }
}

test('landing only suspends latest notes and keeps its introduction visible', async ({
    page,
}) => {
    const response = await performanceStep('server-html', () =>
        page.request.get('/ko')
    )
    const html = await response.text()
    expect(html).toContain('data-page-pending="landing-notes"')
    expect(html.indexOf('<h1')).toBeLessThan(
        html.indexOf('data-page-pending="landing-notes"')
    )
    await performanceStep('navigation', () => page.goto('/ko'))
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('[data-page-pending]')).toHaveCount(0)
})

test('English latest notes reserve the same space as the loaded language hint', async ({
    page,
}) => {
    const html = await (await page.request.get('/en')).text()
    await page.goto('/en')
    const notes = page.getByTestId('landing-latest-notes')
    const hint = notes.getByTestId('article-language-note')
    await expect(hint).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const snapshot = await openSkeletonSnapshot(
        page,
        html,
        'landing-notes',
        'light'
    )
    try {
        const pending = snapshot.locator('[data-page-pending="landing-notes"]')
        await expectLanguageSpace(pending, true)
        const slot = pending.getByTestId('article-language-placeholder')
        await expect(slot).toHaveText(await hint.innerText())
        expect(
            await slot.evaluate((el) => el.getBoundingClientRect().height)
        ).toBe(await hint.evaluate((el) => el.getBoundingClientRect().height))
    } finally {
        await snapshot.close()
    }
})
