import assert from 'node:assert/strict'
import { decodeXML } from 'entities'
import sanitizeHtml from 'sanitize-html'

export function assertArticleBody(html, marker, ...additionalMarkers) {
    // A later streamed fragment must not mask an empty first article.
    const article = sanitizeHtml(html, {
        allowedTags: ['article'],
        allowedAttributes: {},
    }).match(/<article>([\s\S]*?)<\/article>/)?.[1]
    for (const text of [marker, ...additionalMarkers]) {
        assert.ok(
            article?.includes(text),
            'Expected body text in the first article of the server HTML'
        )
    }
}

export function assertSitemapLocations(xml, expected) {
    const locations = new Set(
        [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) =>
            decodeXML(match[1].trim())
        )
    )
    for (const location of expected) {
        assert.ok(
            locations.has(location),
            `Missing sitemap location: ${location}`
        )
    }
}
