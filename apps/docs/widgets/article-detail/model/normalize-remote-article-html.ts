import { decodeHTMLAttribute } from 'entities'
import type { HeadingDepth, TocItem } from 'remark-flexible-toc'
import {
    getCalloutLabel,
    getCalloutVariantFromText,
    type CalloutVariant,
} from '../../../feature/callout/model/callout.ts'
import {
    highlightCode,
    isDiffLanguage,
} from '../../../feature/code-block/lib/highlight-code.ts'
import {
    getCodeDisclosure,
    getCodeDisclosureSummary,
} from '../../../feature/code-block/lib/code-disclosure.ts'
import {
    stripHtmlToCodeText,
    stripHtmlToText,
} from '../../../lib/remote-html-sanitizer.ts'
import { slugifyHeading } from '../../../lib/slugify-heading.ts'

function normalizePlainText(value: string) {
    return value
        .replace(/\u00a0/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
}

function toPlainText(value: string) {
    return normalizePlainText(stripHtmlToText(value))
}

function toCodeText(value: string, language: string) {
    return stripHtmlToCodeText(value, {
        preserveWhitespace: isDiffLanguage(language),
    })
}

function escapeAttribute(value: string) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
}

function inferCodeLanguage(rawAttributes: string) {
    const languageClass = rawAttributes
        .match(/\bclass=(["'])(.*?)\1/i)?.[2]
        ?.split(/\s+/)
        .find((className) => className.startsWith('language-'))
        ?.replace('language-', '')
        .trim()

    if (languageClass) {
        return languageClass
    }

    const dataLanguage = rawAttributes
        .match(/\bdata-language=(["'])(.*?)\1/i)?.[2]
        ?.trim()

    return dataLanguage || 'code'
}

function normalizeCodeLanguage(value: string) {
    return value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-+|-+$/g, '')
}

function normalizeRemoteCodeBlocks(content: string) {
    return content.replace(
        /<pre([^>]*)>\s*<code([^>]*)>([\s\S]*?)<\/code>\s*<\/pre>/gi,
        (_match, preAttributes: string, codeAttributes: string, innerHtml) => {
            const language = inferCodeLanguage(
                `${preAttributes} ${codeAttributes}`
            )
            const normalizedLanguage = normalizeCodeLanguage(language) || 'code'
            const code = toCodeText(innerHtml, normalizedLanguage)

            const highlightedCode = highlightCode(code, normalizedLanguage)
            const languageLabel = escapeAttribute(
                normalizedLanguage.toUpperCase()
            )

            const fullCode = `<pre class="mdx-code-block"><code class="mdx-code-block__code language-${escapeAttribute(
                normalizedLanguage
            )}">${highlightedCode}</code></pre>`
            const disclosure = getCodeDisclosure(code)
            const body = disclosure.collapsible
                ? `<details class="mdx-code-disclosure"><summary>${getCodeDisclosureSummary(disclosure.lineCount, normalizedLanguage)}</summary>${fullCode}</details><pre class="mdx-code-block mdx-code-preview"><code>${highlightCode(disclosure.preview, normalizedLanguage)}</code></pre>`
                : fullCode

            return `<figure class="mdx-code-frame${disclosure.collapsible ? ' mdx-code-frame--collapsible' : ''}">${body}${disclosure.collapsible ? '' : `<figcaption class="mdx-code-frame__language">${languageLabel}</figcaption>`}</figure>`
        }
    )
}

function appendClassName(rawAttributes: string, className: string) {
    const classNameMatch = rawAttributes.match(/\sclass=(["'])(.*?)\1/i)

    if (!classNameMatch) {
        return `${rawAttributes} class="${className}"`
    }

    const [attribute, quote, matchedClassName] = classNameMatch
    const currentClassName = matchedClassName ?? ''

    if (currentClassName.split(/\s+/).includes(className)) {
        return rawAttributes
    }

    return rawAttributes.replace(
        attribute,
        ` class=${quote}${currentClassName} ${className}${quote}`
    )
}

function normalizeRemoteTables(content: string) {
    return content.replace(
        /<table([^>]*)>([\s\S]*?)<\/table>/gi,
        (_match, rawAttributes: string, innerHtml: string) => {
            const attributes = appendClassName(rawAttributes, 'mdx-table')

            return `<div class="mdx-table-scroll" role="region" aria-label="문서 표" tabindex="0"><table${attributes}>${innerHtml}</table></div>`
        }
    )
}

function normalizeRemoteBlockquotes(content: string) {
    return content.replace(
        /<blockquote([^>]*)>/gi,
        (_match, rawAttributes: string) =>
            `<blockquote${appendClassName(rawAttributes, 'mdx-blockquote')}>`
    )
}

function getRemoteCalloutVariant(innerHtml: string): CalloutVariant | null {
    const text = toPlainText(innerHtml)
    return getCalloutVariantFromText(text)
}

function stripRemoteCalloutMarker(innerHtml: string) {
    return innerHtml
        .replace(/(<p[^>]*>\s*)?\[!(NOTE|WARNING|TIP)\]\s*/i, '$1')
        .replace(/<p[^>]*>\s*<\/p>/i, '')
}

function normalizeRemoteCallouts(content: string) {
    return content.replace(
        /<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi,
        (match, innerHtml: string) => {
            const variant = getRemoteCalloutVariant(innerHtml)

            if (!variant) {
                return match
            }

            const label = getCalloutLabel(variant)
            const body = stripRemoteCalloutMarker(innerHtml)

            return `<aside class="mdx-callout mdx-callout--${variant}" role="note" aria-label="${label}"><p class="mdx-callout__label">${label}</p><div class="mdx-callout__content">${body}</div></aside>`
        }
    )
}

// Skip attribute-like text inside other quoted values in sanitized HTML.
function readTargetAttribute(attributes: string, key: 'id' | 'name') {
    for (const match of attributes.matchAll(
        /"[^"]*"|'[^']*'|\s(id|name)=(?:"([^"]*)"|'([^']*)')/gi
    )) {
        if (match[1]?.toLowerCase() === key) {
            // HTML normalizes literal CR/CRLF before decoding character references.
            const raw = match[2] ?? match[3]!
            return {
                value: decodeHTMLAttribute(raw.replace(/\r\n?/g, '\n')),
                index: match.index,
                length: match[0].length,
            }
        }
    }
    return null
}

function decodeBookmarkBase(base: string) {
    if (!base.includes('%')) return base
    // Use forgiving URL percent-decoding, but keep literal + and & as fragment data.
    const escaped = base.replaceAll('+', '%2B').replaceAll('&', '%26')
    return new URLSearchParams('id=' + escaped).get('id')!
}

function remoteHeadingHref(id: string, owners: ReadonlyMap<string, number>) {
    const href = `#${id.replace(/[%\t\n\f\r ]/g, encodeURIComponent)}`
    // Native navigation tries the serialized fragment literally before decoding it.
    // The hydrated TOC always decodes once, so both lookups must agree.
    const literal = new URL(href, 'https://example.invalid/').hash.slice(1)
    if (literal === id || !owners.has(literal)) return href

    const alternate = Array.from(
        new TextEncoder().encode(id),
        (byte) => '%' + byte.toString(16).padStart(2, '0')
    ).join('')
    return owners.has(alternate) ? null : '#' + alternate
}

export function normalizeRemoteArticleHtml(content: string) {
    const toc: TocItem[] = []

    const normalizedContentBlocks = normalizeRemoteBlockquotes(
        normalizeRemoteCallouts(
            normalizeRemoteTables(normalizeRemoteCodeBlocks(content))
        )
    )

    // As in ADR-0027, an authored ID wins even if an earlier generated
    // heading previously shared it. Never duplicate it as a legacy alias.
    const owners = new Map<string, number>()
    const namedAnchors = new Set<string>()
    for (const tag of normalizedContentBlocks.matchAll(/<[a-z][^<>]*>/gi)) {
        const id = readTargetAttribute(tag[0], 'id')?.value
        if (id && !owners.has(id)) owners.set(id, tag.index)
        if (/^<a\s/i.test(tag[0])) {
            const name = readTargetAttribute(tag[0], 'name')?.value
            if (name) namedAnchors.add(name)
        }
    }

    const headings = normalizedContentBlocks.matchAll(
        /<h([1-4])\b([^>]*)>([\s\S]*?)<\/h\1>/gi
    )
    const targets = []
    for (const match of headings) {
        const value = toPlainText(match[3]!)
        if (!value) continue
        const attributes = match[2]!
        const attr = readTargetAttribute(attributes, 'id')
        const base = attr?.value || slugifyHeading(value)
        // The old renderer emitted a slug only when the ID attribute was absent.
        // Those IDs already took precedence over a[name], even if the link came first.
        if (!attr && base && !owners.has(base)) owners.set(base, match.index)
        targets.push({
            match,
            value,
            attributes,
            attr,
            id: base || 'section',
        })
    }

    // Reserve remaining names before assigning any new suffix or fallback ID.
    for (const name of namedAnchors) {
        if (!owners.has(name)) owners.set(name, -1)
    }

    // A later duplicate's suffix can itself be an earlier link's literal fragment.
    const nextSuffix = new Map<string, number>()
    for (const target of targets) {
        const offset = target.match.index
        const base = target.id
        if (owners.has(base) && owners.get(base) !== offset) {
            // Never turn a saved encoded URL into a literal match for a different heading.
            const decoded = decodeBookmarkBase(base)
            let suffix = nextSuffix.get(base) ?? 1
            while (
                owners.has(`${base}-${suffix}`) ||
                (decoded !== base && owners.has(`${decoded}-${suffix}`))
            ) {
                suffix++
            }
            target.id = `${base}-${suffix}`
            nextSuffix.set(base, suffix + 1)
        }
        owners.set(target.id, offset)
    }

    let nextAnchor = 1
    const chunks: string[] = []
    let cursor = 0
    for (const target of targets) {
        const { match, value, attributes, attr } = target
        const offset = match.index
        let id = target.id
        let href = remoteHeadingHref(id, owners)
        let alias = ''
        if (!href) {
            // For example, "%" has only one encoded spelling and "%25" may be taken.
            // Keep the old target at this heading, like the MDX compatibility anchors.
            alias = `<span class="mdx-heading-alias" aria-hidden="true" id="${escapeAttribute(id)}"></span>`
            do {
                id = `toc-section-${nextAnchor++}`
            } while (owners.has(id))
            owners.set(id, offset)
            href = '#' + id
        }
        const idAttribute = ` id="${escapeAttribute(id)}"`
        const updated =
            attr?.value === id
                ? attributes
                : attr
                  ? attributes.slice(0, attr.index) +
                    idAttribute +
                    attributes.slice(attr.index + attr.length)
                  : attributes + idAttribute
        chunks.push(
            normalizedContentBlocks.slice(cursor, offset),
            `<h${match[1]}${updated}>${alias}`
        )
        cursor = offset + match[0].indexOf('>') + 1
        toc.push({
            value,
            depth: Number(match[1]) as HeadingDepth,
            href,
            numbering: [],
            parent: 'root',
        })
    }
    chunks.push(normalizedContentBlocks.slice(cursor))
    return { content: chunks.join(''), toc }
}
