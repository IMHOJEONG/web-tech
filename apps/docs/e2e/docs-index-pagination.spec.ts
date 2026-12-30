import {
    expect,
    test,
    type Locator,
    type Page,
    type Request,
} from '@playwright/test'
import { readyDocsIndex } from './helpers/docs-index'

async function openTitleIndex(page: Page, locale: string, name: string) {
    await page.goto(`/${locale}/docs?sort=title`)
    const navigation = readyDocsIndex(page)
        .getByTestId('docs-index-results')
        .getByRole('navigation', { name, exact: true })
    await expect(navigation).toBeVisible()
    // The shell trigger is disabled in server HTML, even on desktop.
    await expect(page.getByTestId('mobile-nav-drawer-trigger')).toBeEnabled()
    await expect(page.getByTestId('content-pending')).toHaveCount(0)
    await expect(navigation.locator('[aria-current="page"]')).toHaveText('1')
    return navigation
}

function paginationState(navigation: Locator) {
    return navigation.locator('[aria-current="page"]').evaluateAll((links) => ({
        url: location.pathname + location.search + location.hash,
        current: links.map((link) => link.textContent?.trim()),
        pending: Boolean(document.querySelector('[data-page-pending="docs"]')),
    }))
}

function expectPage(navigation: Locator, href: string, number: string) {
    // Read both signals in one DOM snapshot, not two consecutive 5s waits.
    return expect
        .poll(() => paginationState(navigation))
        .toEqual({ url: href, current: [number], pending: false })
}

async function clickLastPage(
    navigation: Locator,
    locale: string,
    number: string
) {
    const page = navigation.page()
    const href = `/${locale}/docs?page=${number}&sort=title`
    const last = navigation.getByRole('link', { name: number, exact: true })
    await expect(last).toHaveAttribute('href', href)
    const requests: Request[] = []
    const observe = (request: Request) => {
        const url = new URL(request.url())
        if (
            url.pathname === `/${locale}/docs` &&
            url.searchParams.get('page') === number
        )
            requests.push(request)
    }
    page.on('request', observe)
    try {
        await last.click()
        await expectPage(navigation, href, number)
    } catch (error) {
        // Never wait for an outstanding response or print its URL, headers or body.
        console.warn(
            '[pagination] target requests',
            requests.map((request) => ({
                rsc: request.headers().rsc === '1',
                prefetch: request.headers()['next-router-prefetch'] === '1',
                status: request.existingResponse()?.status() ?? null,
                failed: Boolean(request.failure()),
                responseEndMs: Math.round(request.timing().responseEnd),
            }))
        )
        throw error
    } finally {
        page.off('request', observe)
    }
}

for (const locale of ['ko', 'en']) {
    const labels =
        locale === 'ko'
            ? {
                  navigation: '전체 문서 페이지 이동',
                  previous: '이전',
                  next: '다음',
              }
            : {
                  navigation: 'All documents pagination',
                  previous: 'Previous',
                  next: 'Next',
              }

    test(`${locale}: last page requires the response, not just a completed click`, async ({
        page,
    }, testInfo) => {
        test.skip(
            testInfo.project.name !== 'chromium-desktop',
            'Desktop route race'
        )
        let release!: () => void
        const gate = new Promise<void>((resolve) => {
            release = resolve
        })
        const held = new Set<string>()
        await page.route(
            (url) =>
                url.pathname === `/${locale}/docs` &&
                url.searchParams.get('sort') === 'title' &&
                url.searchParams.has('page'),
            async (route) => {
                const request = route.request()
                if (request.headers().rsc !== '1') return route.continue()
                const response = await route.fetch({ maxRedirects: 0 })
                if (response.status() === 200) {
                    held.add(new URL(request.url()).searchParams.get('page')!)
                }
                await gate
                await route.fulfill({ response })
            }
        )
        try {
            const navigation = await openTitleIndex(
                page,
                locale,
                labels.navigation
            )
            const last = navigation.getByRole('link', { name: /^\d+$/ }).last()
            const number = await last.innerText()
            const href = `/${locale}/docs?page=${number}&sort=title`
            await last.click()
            await expect.poll(() => held.has(number)).toBe(true)
            expect(await paginationState(navigation)).toEqual({
                url: `/${locale}/docs?sort=title`,
                current: ['1'],
                pending: false,
            })
            // Keep the real assertion deadline: a held response must still fail.
            await expect(expectPage(navigation, href, number)).rejects.toThrow(
                /toEqual/
            )
            release()
            await expectPage(navigation, href, number)
            await expect(
                navigation.getByRole('link', {
                    name: labels.next,
                    exact: true,
                })
            ).toHaveAttribute('aria-disabled', 'true')
        } finally {
            release()
            await page.unrouteAll({ behavior: 'wait' })
        }
    })

    for (const boundary of ['first', 'last'] as const) {
        test(`${locale}: ${boundary} page cannot activate the disabled direction`, async ({
            page,
        }) => {
            const navigation = await openTitleIndex(
                page,
                locale,
                labels.navigation
            )
            const lastPage = await navigation
                .getByRole('link', { name: /^\d+$/ })
                .last()
                .innerText()
            if (boundary === 'last') {
                await clickLastPage(navigation, locale, lastPage)
            }

            const disabled = navigation.getByRole('link', {
                name: boundary === 'first' ? labels.previous : labels.next,
                exact: true,
            })
            const beforeUrl = page.url()
            await expect(disabled).toHaveAttribute('aria-disabled', 'true')
            expect(await disabled.getAttribute('href')).toBeNull()
            expect(
                await disabled.evaluate(
                    (element) => (element as HTMLElement).tabIndex
                )
            ).toBe(-1)

            // A real pointer click must not navigate; Playwright's locator.click rejects aria-disabled.
            // A fully intersecting control can still sit behind the fixed mobile navigation.
            await disabled.evaluate((element) =>
                element.scrollIntoView({ block: 'center', behavior: 'instant' })
            )
            await expect(disabled).toBeInViewport({ ratio: 1 })
            const bounds = (await disabled.boundingBox())!
            const point = {
                x: bounds.x + bounds.width / 2,
                y: bounds.y + bounds.height / 2,
            }
            expect(
                await disabled.evaluate(
                    (element, { x, y }) =>
                        element.contains(document.elementFromPoint(x, y)),
                    point
                )
            ).toBe(true)
            await page.mouse.click(point.x, point.y)
            await expect(page).toHaveURL(beforeUrl)

            await page.getByRole('main').focus()
            await disabled.evaluate((element) =>
                (element as HTMLElement).focus()
            )
            await expect(page.getByRole('main')).toBeFocused()
            await page.keyboard.press('Enter')
            await expect(page).toHaveURL(beforeUrl)

            // Adjacent number links remain in the tab order; the disabled control does not.
            const numberLink = navigation.getByRole('link', { name: /^\d+$/ })
            await (
                boundary === 'first' ? numberLink.first() : numberLink.last()
            ).focus()
            await page.keyboard.press(
                boundary === 'first' ? 'Shift+Tab' : 'Tab'
            )
            await expect(disabled).not.toBeFocused()
            await expect(
                navigation.locator('[aria-current="page"]')
            ).toHaveText(boundary === 'first' ? '1' : lastPage)
        })
    }

    test(`${locale}: enabled directions preserve sorting with mouse and keyboard`, async ({
        page,
    }) => {
        const navigation = await openTitleIndex(page, locale, labels.navigation)
        await navigation
            .getByRole('link', { name: labels.next, exact: true })
            .click()
        await expect(page).toHaveURL(
            new RegExp(`/${locale}/docs\\?page=2&sort=title$`)
        )
        await expect(navigation.locator('[aria-current="page"]')).toHaveText(
            '2'
        )
        const previous = navigation.getByRole('link', {
            name: labels.previous,
            exact: true,
        })
        await previous.focus()
        await page.keyboard.press('Enter')
        await expect(page).toHaveURL(
            new RegExp(`/${locale}/docs\\?sort=title$`)
        )
        await expect(navigation.locator('[aria-current="page"]')).toHaveText(
            '1'
        )
    })
}
