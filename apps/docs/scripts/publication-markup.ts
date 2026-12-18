import sanitizeHtml from 'sanitize-html'

// Reserve the normalized article tag for real MDX bodies, not cards or nested articles.
function normalizeContainer(name: string, attrs: Record<string, string>) {
    const isBody = attrs.class?.split(/[\t\n\f\r ]+/).includes('mdx-wrapper')
    return {
        tagName: isBody ? 'article' : name === 'article' ? 'section' : 'span',
        attribs: {},
    }
}

export function publicMarkup(html: string): string {
    // Parse before matching boundaries: hydration scripts cannot forge a card/body.
    return sanitizeHtml(html, {
        allowedTags: [
            'main',
            'a',
            'article',
            'section',
            'h1',
            'h2',
            'h3',
            'p',
            'span',
        ],
        allowedAttributes: { a: ['href'] },
        nonTextTags: ['script', 'style', 'textarea', 'noscript', 'template'],
        transformTags: { div: normalizeContainer, article: normalizeContainer },
    })
}

export function publicationBodies(html: string): string[] {
    const markup = publicMarkup(html)
    const bodies: string[] = []
    let depth = 0
    let start = 0
    // Only the outermost normalized wrapper delimits a document.
    for (const tag of markup.matchAll(/<\/?article>/g)) {
        if (tag[0] === '<article>') {
            if (depth === 0) start = tag.index + tag[0].length
            depth++
        } else if (depth > 0) {
            depth--
            if (depth === 0) bodies.push(markup.slice(start, tag.index))
        }
    }
    return bodies
}
