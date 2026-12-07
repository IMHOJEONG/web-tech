import { expect, test } from '@playwright/test'
import {
    openDocsIndexFilters,
    readyDocsIndex,
    visibleDocsIndexFilters,
} from './helpers/docs-index'
import { holdDocsIndexCompletion } from './helpers/streamed-docs-index'
import { followLink, followNavigation } from './helpers/follow-link'

for (const locale of ['ko', 'en']) {
    test(`${locale}: search submits the visible value typed before hydration`, async ({
        page,
    }) => {
        let releaseScripts = () => {}
        const scriptsReady = new Promise<void>((resolve) => {
            releaseScripts = resolve
        })
        await page.route('**/*', async (route) => {
            if (route.request().resourceType() === 'script') await scriptsReady
            await route.continue()
        })
        try {
            await page.goto(`/${locale}/docs`, { waitUntil: 'commit' })
            await expect(page.getByTestId('content-pending')).toHaveCount(0)
            const input = page.getByRole('main').getByRole('searchbox')
            await expect(input).toBeEnabled()
            const trigger = page.getByTestId('mobile-nav-drawer-trigger')
            await expect(trigger).toBeDisabled()
            await input.fill('React')
            await expect(input).toHaveValue('React')
            releaseScripts()
            await expect(trigger).toBeEnabled()
            await followNavigation(page, `/${locale}/docs?q=React`, () =>
                input.press('Enter')
            )
            await expect(input).toHaveValue('React')
        } finally {
            releaseScripts()
            if (!page.isClosed()) await page.unrouteAll({ behavior: 'wait' })
        }
    })

    test(`${locale}: streamed search preserves the same query and filter selections`, async ({
        page,
        baseURL,
    }) => {
        const target = new URL(
            `/${locale}/docs?q=++React++&q=ignored&section=web&section=mobile&sort=title&tag=React&collection=react-boundaries&page=2`,
            baseURL
        ).href
        const stream = await holdDocsIndexCompletion(page, target)
        try {
            await page.goto(target, { waitUntil: 'commit' })
            const pending = page.getByTestId('content-pending')
            const pendingQuery = pending.getByRole('searchbox')
            await expect(pendingQuery).toBeDisabled()
            await expect(pendingQuery).toHaveValue('React')
            const pendingHeading = pending.getByRole('heading', { level: 1 })
            await expect(pendingHeading).toContainText('React')

            const pendingSelections = pending
                .getByTestId('docs-index-active-filters')
                .getByRole('link')
            await expect(pendingSelections).toHaveCount(3)
            const pendingLabels = await pendingSelections.allTextContents()
            const pendingHrefs = await pendingSelections.evaluateAll((links) =>
                links.map((link) => link.getAttribute('href'))
            )
            expect(
                pendingHrefs.map((href) =>
                    Object.fromEntries(new URL(href ?? '', target).searchParams)
                )
            ).toEqual([
                { q: 'React', tag: 'react', collection: 'react-boundaries' },
                { q: 'React', section: 'web', collection: 'react-boundaries' },
                { q: 'React', section: 'web', tag: 'react' },
            ])
            const heading = (await pendingHeading.innerText()).trim()

            stream.release()
            await expect(pending).toHaveCount(0)
            await expect(page.getByRole('main')).toHaveCount(1)
            const ready = readyDocsIndex(page)
            await expect(ready.getByRole('searchbox')).toBeEnabled()
            await expect(ready.getByRole('searchbox')).toHaveValue('React')
            await expect(ready.getByRole('heading', { level: 1 })).toHaveText(
                heading
            )
            const selections = ready
                .getByTestId('docs-index-active-filters')
                .getByRole('link')
            await expect(selections).toHaveText(pendingLabels)
            for (const [i, href] of pendingHrefs.entries()) {
                expect(href).not.toBeNull()
                await expect(selections.nth(i)).toHaveAttribute('href', href!)
            }
            await expect(
                ready.getByTestId('docs-index-results').getByRole('link')
            ).toHaveCount(2)
        } finally {
            await stream.dispose()
        }
    })

    test(`${locale}: streamed fallback cannot discard typed search text`, async ({
        page,
        baseURL,
    }) => {
        const target = new URL(`/${locale}/docs`, baseURL).href
        const stream = await holdDocsIndexCompletion(page, target)
        try {
            await page.goto(target, { waitUntil: 'commit' })
            const pending = page.getByTestId('content-pending')
            await expect(pending.getByRole('searchbox')).toBeDisabled()
            await expect(
                pending.locator('button[type="submit"]')
            ).toBeDisabled()
            stream.release()
            await expect(pending).toHaveCount(0)
            const input = page.getByRole('main').getByRole('searchbox')
            await expect(input).toBeEnabled()
            await input.fill('React')
            await followNavigation(page, `/${locale}/docs?q=React`, () =>
                input.press('Enter')
            )
            await expect(page).toHaveURL(
                new URL(`/${locale}/docs?q=React`, baseURL).href
            )
            await expect(input).toHaveValue('React')
        } finally {
            await stream.dispose()
        }
    })

    test(`${locale}: streamed fallback cannot satisfy filter readiness`, async ({
        page,
        baseURL,
    }, testInfo) => {
        const pageErrors: string[] = []
        page.on('pageerror', (error) => pageErrors.push(error.message))
        const target = new URL(
            `/${locale}/docs?section=web&sort=title`,
            baseURL
        ).href
        const stream = await holdDocsIndexCompletion(page, target)
        try {
            await page.goto(target, { waitUntil: 'commit' })
            const pending = page.getByTestId('content-pending')
            const fallback = pending.getByTestId('docs-index-filters')
            await expect(fallback).toBeVisible()
            await expect(
                pending
                    .getByTestId('docs-index-active-filters')
                    .getByRole('link')
            ).toHaveCount(2)
            await expect(visibleDocsIndexFilters(page)).toHaveCount(0)

            // Native details work before hydration, but this is not the final DOM.
            const pendingSummary = fallback.locator('summary')
            await pendingSummary.focus()
            await expect(pendingSummary).toBeFocused()
            await page.keyboard.press('Enter')
            await expect(fallback).toHaveAttribute('open')
            const fallbackNode = await fallback.elementHandle()
            stream.release()
            await openDocsIndexFilters(page)
            await expect(pending).toHaveCount(0)
            expect(
                await fallbackNode!.evaluate((node) => node.isConnected)
            ).toBe(false)

            const sort = visibleDocsIndexFilters(page).locator(
                'a[href*="sort=section"]'
            )
            await followLink(page, sort, (await sort.getAttribute('href'))!)
            await expect
                .poll(() =>
                    Object.fromEntries(new URL(page.url()).searchParams)
                )
                .toEqual({ section: 'web', sort: 'section' })
            await expect(
                readyDocsIndex(page)
                    .getByTestId('docs-index-active-filters')
                    .getByRole('link')
            ).toHaveText(['Web', locale === 'ko' ? '섹션순' : 'Section'])
            const summary = visibleDocsIndexFilters(page).locator('summary')
            await openDocsIndexFilters(page)
            await summary.focus()
            await expect(summary).toBeFocused()
            await page.keyboard.press('Enter')
            await expect(visibleDocsIndexFilters(page)).not.toHaveAttribute(
                'open'
            )
            expect(pageErrors).toEqual([])
            await testInfo.attach('filter-readiness', {
                body: JSON.stringify({
                    locale,
                    fallbackRejected: true,
                    fallbackDetached: true,
                    sort: 'section',
                    keyboardClosed: true,
                }),
                contentType: 'application/json',
            })
        } finally {
            await stream.dispose()
        }
    })

    test(`${locale}: fallback filters cannot satisfy readiness before streamed results`, async ({
        page,
        baseURL,
    }) => {
        const target = new URL(
            `/${locale}/docs?section=web&sort=title`,
            baseURL
        ).href
        const stream = await holdDocsIndexCompletion(page, target)
        try {
            await page.goto(target, { waitUntil: 'commit' })
            const pending = page.getByTestId('content-pending')
            const fallback = pending.getByTestId('docs-index-filters')
            await expect(fallback).toBeVisible()
            await expect(fallback).not.toHaveAttribute('open')
            await expect(
                pending
                    .getByTestId('docs-index-active-filters')
                    .getByRole('link')
            ).toHaveCount(2)
            // An unchanged visible skeleton must not pass the production helper.
            await expect(visibleDocsIndexFilters(page)).toHaveCount(0)
            const fallbackNode = await fallback.elementHandle()
            expect(fallbackNode).not.toBeNull()
            stream.release()
            await openDocsIndexFilters(page)
            await expect(pending).toHaveCount(0)
            expect(
                await fallbackNode!.evaluate((node) => node.isConnected)
            ).toBe(false)
            const sort = visibleDocsIndexFilters(page).locator(
                'a[href*="sort=section"]'
            )
            await followLink(page, sort, (await sort.getAttribute('href'))!)
            await expect
                .poll(() =>
                    Object.fromEntries(new URL(page.url()).searchParams)
                )
                .toEqual({ section: 'web', sort: 'section' })
            const active = page.locator(
                'main:visible [data-testid="docs-index-active-filters"]'
            )
            await expect(active.getByRole('link')).toHaveText([
                'Web',
                locale === 'ko' ? '섹션순' : 'Section',
            ])
            await openDocsIndexFilters(page)
            const summary = visibleDocsIndexFilters(page).locator('summary')
            await summary.focus()
            await expect(summary).toBeFocused()
            await page.keyboard.press('Enter')
            await expect(visibleDocsIndexFilters(page)).not.toHaveAttribute(
                'open'
            )
        } finally {
            await stream.dispose()
        }
    })
}
