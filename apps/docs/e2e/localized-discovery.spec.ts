import { expect, test } from '@playwright/test'
import { followLink } from './helpers/follow-link'
import ko from '../shared/message/ko.json' with { type: 'json' }
import en from '../shared/message/en.json' with { type: 'json' }

const routes = [
    {
        path: '',
        heading: [ko.rootLanding.hero.title, en.rootLanding.hero.title],
    },
    {
        path: '/feed',
        heading: [ko.feedLeadStory.label, en.feedLeadStory.label],
    },
    {
        path: '/mobile',
        heading: [
            ko.channelHub.mobile.hero.title,
            en.channelHub.mobile.hero.title,
        ],
    },
    {
        path: '/category/computer-science/os',
        heading: ['OS 관련 글', 'Notes on OS'],
    },
    {
        path: '/terms',
        heading: [ko.staticPages.terms.title, en.staticPages.terms.title],
    },
]

for (const { path, heading } of routes) {
    test(`localized discovery: ${path || '/'} keeps its language when switched`, async ({
        page,
    }) => {
        const query = path === '/feed' ? '?topic=web' : ''
        const response = await page.goto('/ko' + path + query)
        expect(response?.status()).toBe(200)
        const switcher = page.getByRole('link', {
            name: 'View in English',
            exact: true,
        })
        await expect(switcher).toHaveAttribute('href', '/en' + path + query)
        const title = page.getByRole('main').getByRole('heading', { level: 1 })
        await expect(title).toHaveText(heading[0]!)
        const destination = '/en' + path + query
        const destinationUrl = new URL(destination, page.url()).href
        const [documentResponse] = await Promise.all([
            page.waitForResponse(
                (res) =>
                    res.request().isNavigationRequest() &&
                    res.frame() === page.mainFrame() &&
                    res.url() === destinationUrl
            ),
            followLink(page, switcher, destination),
        ])
        expect(documentResponse.status()).toBe(200)
        await expect(page.locator('html')).toHaveAttribute('lang', 'en')
        await expect(title).toHaveText(heading[1]!)
        const canonical = page.locator('link[rel=canonical]')
        await expect(canonical).toHaveCount(1)
        await expect(canonical).toHaveAttribute(
            'href',
            new RegExp('/en' + path + '$')
        )
        await expect(
            page.getByRole('link', { name: '한국어로 보기', exact: true })
        ).toHaveAttribute('href', '/ko' + path + query)
        if (path === '/category/computer-science/os') {
            await expect(
                page.getByText(en.category.summaries.topics.os, { exact: true })
            ).toBeVisible()
        }
        expect(
            await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth
            )
        ).toBe(true)
        await page.goBack()
        await expect(page).toHaveURL('/ko' + path + query)
        await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
        await expect(title).toHaveText(heading[0]!)
        await expect(canonical).toHaveCount(1)
        await expect(canonical).toHaveAttribute(
            'href',
            new RegExp('/ko' + path + '$')
        )
    })
}

test('server HTML and sitemap agree on both language versions of each navigation page', async ({
    page,
    request,
}) => {
    const sitemap = await request.get('/sitemap.xml')
    expect(sitemap.status()).toBe(200)
    const entries = await page.evaluate(
        (text) => {
            const xml = new DOMParser().parseFromString(text, 'application/xml')
            return Array.from(
                xml.getElementsByTagNameNS('*', 'url'),
                (node) => ({
                    url: node.getElementsByTagNameNS('*', 'loc')[0]
                        ?.textContent,
                    links: Array.from(
                        node.getElementsByTagNameNS('*', 'link'),
                        (link) => [
                            link.getAttribute('hreflang'),
                            link.getAttribute('href'),
                        ]
                    ).sort(),
                })
            )
        },
        await sitemap.text()
    )
    for (const { path } of routes) {
        const titles = new Set<string>()
        for (const lang of ['ko', 'en']) {
            const route = '/' + lang + path
            const res = await request.get(route, {
                maxRedirects: 0,
                headers: { 'Accept-Language': lang === 'ko' ? 'en' : 'ko' },
            })
            expect(res.status()).toBe(200)
            expect(res.headers()['x-robots-tag'] ?? '').not.toMatch(/noindex/i)
            const meta = await page.evaluate(
                (html) => {
                    const doc = new DOMParser().parseFromString(
                        html,
                        'text/html'
                    )
                    const pending = doc.querySelector(
                        '[data-page-pending="category-sub"]'
                    )
                    return {
                        pendingTitle: pending?.querySelector('h1')?.textContent,
                        pendingText: pending?.textContent,
                        lang: doc.documentElement.lang,
                        title: doc.title,
                        canon: Array.from(
                            doc.querySelectorAll('link[rel=canonical]'),
                            (el) => el.getAttribute('href')
                        ),
                        og: doc
                            .querySelector('meta[property="og:url"]')
                            ?.getAttribute('content'),
                        robots: Array.from(
                            doc.querySelectorAll('meta[name=robots]'),
                            (el) => el.getAttribute('content')
                        ).join(' '),
                        links: Array.from(
                            doc.querySelectorAll(
                                'link[rel=alternate][hreflang]'
                            ),
                            (el) => [
                                el.getAttribute('hreflang'),
                                el.getAttribute('href'),
                            ]
                        ).sort(),
                    }
                },
                await res.text()
            )
            expect(meta.lang).toBe(lang)
            if (path === '/category/computer-science/os') {
                const copy = lang === 'ko' ? ko : en
                expect(meta.pendingTitle).toBe(
                    copy.category.sub.title.replace('{topic}', 'OS')
                )
                expect(meta.pendingText).toContain(
                    copy.category.summaries.topics.os
                )
            }
            expect(meta.title).toMatch(
                lang === 'ko' ? /[가-힣]/ : /^[^가-힣]+$/
            )
            titles.add(meta.title)
            expect(meta.robots).not.toMatch(/noindex/i)
            expect(meta.canon).toHaveLength(1)
            const origin = new URL(meta.canon[0]!).origin
            const url = origin + route
            const links = [
                ['en', origin + '/en' + path],
                ['ko', origin + '/ko' + path],
            ]
            expect(meta.canon).toEqual([url])
            expect(meta.og).toBe(url)
            expect(meta.links).toEqual(links)
            expect(entries.filter((entry) => entry.url === url)).toEqual([
                { url, links },
            ])
        }
        expect(titles.size).toBe(2)
    }
})
