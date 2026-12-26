import { chromium, type Page } from '@playwright/test'
import { isSearchSuggestionsResponse } from '../lib/search-suggestions.ts'

const origin = 'https://heap-forge.app'
const query = 'React'

function check(condition: unknown): asserts condition {
    if (!condition) throw new Error('Unexpected production response')
}

// Never forward page text, URLs, cookies or Playwright exception details to CI.
export async function step<T>(name: string, run: () => Promise<T>) {
    const started = performance.now()
    let result = 'FAIL'
    try {
        const value = await run()
        result = 'PASS'
        return value
    } catch {
        throw new Error(name)
    } finally {
        console.log(
            result,
            name,
            Math.round(performance.now() - started) + 'ms'
        )
    }
}

export function validateArticleUrl(href: string) {
    const url = new URL(href, origin)
    check(
        url.origin === origin &&
            !url.username &&
            !url.password &&
            url.pathname.startsWith('/ko/docs/') &&
            url.pathname.length > '/ko/docs/'.length &&
            !url.search &&
            !url.hash
    )
    return url
}

export async function searchAndRead(page: Page) {
    const results = page.getByTestId('docs-index-results')
    const first = results.locator('a[href^="/ko/docs/"]:visible').first()
    await step('index', async () => {
        const response = await page.goto(origin + '/ko/docs', {
            waitUntil: 'domcontentloaded',
        })
        check(response?.status() === 200 && page.url() === origin + '/ko/docs')
        await first.waitFor()
    })
    const article = await step('search', async () => {
        const field = page.getByRole('main').getByRole('searchbox')
        await field.fill(query)
        await field.press('Enter')
        await page.waitForURL(origin + '/ko/docs?q=' + query, {
            waitUntil: 'domcontentloaded',
        })
        await results
            .getByRole('heading', { name: '검색과 가장 가까운 문서' })
            .waitFor()
        await first.waitFor()
        const href = await first.getAttribute('href')
        check(href)
        return validateArticleUrl(href)
    })
    await step('suggestions', async () => {
        const response = await page.request.get(
            origin + '/api/search/suggestions?q=' + query,
            { maxRedirects: 0 }
        )
        check(response.status() === 200)
        const data: unknown = await response.json()
        check(
            isSearchSuggestionsResponse(data) &&
                data.query === query &&
                data.results.some(
                    (item) => '/ko' + item.href === article.pathname
                )
        )
    })
    await step('article', async () => {
        await first.click()
        await page.waitForURL(article.href, { waitUntil: 'domcontentloaded' })
        const body = page.locator(
            'main article.mdx-wrapper[data-offline-content]:visible'
        )
        await body.waitFor()
        await body
            .locator('[data-offline-loading]')
            .waitFor({ state: 'detached' })
        await body
            .locator('p, h2, li, pre')
            .filter({ hasText: /\S/ })
            .first()
            .waitFor()
        check(
            (await page
                .locator('link[rel="canonical"]')
                .getAttribute('href')) === article.href
        )
        check(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth + 1
            )
        )
    })
    return article
}

async function discovery(page: Page, article: URL) {
    await step('sitemap', async () => {
        const response = await page.request.get(origin + '/sitemap.xml', {
            maxRedirects: 0,
        })
        check(
            response.status() === 200 &&
                response.headers()['content-type']?.includes('xml')
        )
        const xml = await response.text()
        check(
            await page.evaluate(
                ({ xml, href }) => {
                    const doc = new DOMParser().parseFromString(
                        xml,
                        'application/xml'
                    )
                    return (
                        doc.documentElement.localName === 'urlset' &&
                        Array.from(doc.querySelectorAll('url > loc')).some(
                            (loc) => loc.textContent?.trim() === href
                        )
                    )
                },
                { xml, href: article.href }
            )
        )
    })
    await step('og-image', async () => {
        const value = await page
            .locator('meta[property="og:image"]')
            .first()
            .getAttribute('content')
        check(value)
        const image = new URL(value)
        check(
            image.origin === origin &&
                !image.username &&
                !image.password &&
                image.pathname === '/og/article.png'
        )
        const response = await page.request.get(image.href, { maxRedirects: 0 })
        check(
            response.status() === 200 &&
                response.headers()['content-type']?.startsWith('image/png')
        )
        check(
            (await response.body())
                .subarray(0, 8)
                .equals(Buffer.from('89504e470d0a1a0a', 'hex'))
        )
    })
}

async function checkReading(page: Page, article: URL) {
    await step('font', async () => {
        await page.waitForFunction(() =>
            Array.from(document.fonts).some(
                (face) =>
                    /^["']?notoSansKr["']?$/i.test(face.family) &&
                    face.status === 'loaded'
            )
        )
    })
    const section = await step('toc', async () => {
        const panel = page.locator(
            'aside:visible details, [data-testid="article-mobile-toc"]:visible details'
        )
        if (!(await panel.evaluate((node) => node.hasAttribute('open'))))
            await panel.locator('summary').click()
        await panel.locator('nav a[aria-current="location"]').waitFor()
        const heading = await page
            .locator('[data-offline-content] h2:visible')
            .first()
            .innerText()
        check(heading.trim())
        return heading.trim()
    })

    await step('offline-save', async () => {
        await page
            .getByRole('button', { name: '오프라인 저장', exact: true })
            .click()
        await page
            .getByRole('button', { name: '저장본 업데이트', exact: true })
            .waitFor()
    })
    await step('offline-open', async () => {
        await page.context().setOffline(true)
        const response = await page.reload({ waitUntil: 'domcontentloaded' })
        check(response?.fromServiceWorker() && page.url() === article.href)
        await page.locator('header time').waitFor()
        await page
            .locator('main')
            .getByRole('heading', { level: 1 })
            .first()
            .waitFor()
        await page
            .locator('main')
            .getByRole('heading', { level: 2, name: section, exact: true })
            .first()
            .waitFor()
    })
}

async function main() {
    const browser = await chromium.launch()
    try {
        for (const width of [390, 1280]) {
            console.log('viewport', width)
            const context = await browser.newContext({
                viewport: { width, height: 844 },
                locale: 'ko-KR',
            })
            try {
                context.setDefaultTimeout(15000)
                const page = await context.newPage()
                const article = await searchAndRead(page)
                if (width === 390) await discovery(page, article)
                await checkReading(page, article)
            } finally {
                await context.close()
            }
        }
    } finally {
        await browser.close()
    }
}

if (import.meta.main) {
    main().catch(() => {
        console.error('Production smoke failed.')
        process.exitCode = 1
    })
}
