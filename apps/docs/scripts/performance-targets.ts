import type { Page } from '@playwright/test'

export const origin = 'https://heap-forge.app'
// Keep the pair stable across runs. Never silently substitute a different article.
export const defaults = [
    '/ko/docs/web/javascript-event-loop-runtime',
    '/ko/docs/category/fe/browser/critical-rendering-path-diagnosis',
]

function original(path: string) {
    return origin + path.replace(/^\/(?:en\/|ko\/)?docs\//, '/ko/docs/')
}

export async function checkTargets(page: Page, paths: string[], xml: string) {
    for (const path of paths) {
        if (
            !/^\/(?:(?:ko|en)\/)?docs\/[a-zA-Z0-9_%-]+(?:\/[a-zA-Z0-9_%-]+)*$/.test(
                path
            )
        )
            throw new Error(
                'Pass public docs paths only, without query strings.'
            )
    }
    const urls = await page.evaluate((xml) => {
        const doc = new DOMParser().parseFromString(xml, 'application/xml')
        if (
            doc.documentElement.localName !== 'urlset' ||
            doc.querySelector('parsererror')
        )
            throw new Error('Invalid sitemap')
        return Array.from(doc.querySelectorAll('url > loc'), (el) =>
            el.textContent?.trim()
        )
    }, xml)
    for (const path of paths) {
        if (urls.filter((url) => url === original(path)).length !== 1)
            throw new Error('Expected exactly one sitemap entry for ' + path)
    }
}

export const articleSelector =
    'main article.mdx-wrapper[data-offline-content]:visible'

// Runs in the page. Check the current sample without scrolling or loading more resources.
function hasRenderedContent(article: Element) {
    const visibility = { opacityProperty: true, visibilityProperty: true }
    const text = document.createTreeWalker(article, NodeFilter.SHOW_TEXT)
    const range = document.createRange()
    for (let node = text.nextNode(); node; node = text.nextNode()) {
        if (!node.textContent?.trim()) continue
        let parent = node.parentElement
        if (parent?.closest('script, style, noscript, template')) continue
        // A display:contents wrapper has no box of its own.
        while (parent && getComputedStyle(parent).display === 'contents')
            parent = parent.parentElement
        if (!parent?.checkVisibility(visibility)) continue
        range.selectNodeContents(node)
        const { width, height } = range.getBoundingClientRect()
        if (width > 0 && height > 0) return true
    }

    for (const image of article.querySelectorAll('img')) {
        if (!image.complete || !image.naturalWidth || !image.naturalHeight)
            continue
        if (!image.checkVisibility(visibility)) continue
        const { width, height } = image.getBoundingClientRect()
        if (width > 0 && height > 0) return true
    }
    return false
}

export async function checkArticle(page: Page, path: string) {
    const url = page.url()
    const matches = path.startsWith('/docs/')
        ? ['ko', 'en'].some((lang) => url === origin + '/' + lang + path)
        : url === origin + path
    if (!matches) throw new Error('Unexpected article destination')
    const valid = await page.evaluate((expected) => {
        const links = document.querySelectorAll<HTMLLinkElement>(
            'link[rel="canonical"]'
        )
        const excluded = document.querySelector(
            'meta[name="robots" i][content*="noindex" i], meta[name="robots" i][content*="none" i]'
        )
        return !excluded && links.length === 1 && links[0]?.href === expected
    }, original(path))
    if (!valid) throw new Error('Unexpected article indexing metadata')
    const article = page.locator(articleSelector)
    if (
        (await article.count()) !== 1 ||
        (await article.locator('[data-offline-loading]').count()) ||
        !(await article.evaluate(hasRenderedContent))
    )
        throw new Error('Expected a single ready article')
    return article
}
