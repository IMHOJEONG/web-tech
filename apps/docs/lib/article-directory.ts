import type { SearchData } from './get-search-data.ts'
import { canonicalArticlePath } from '../shared/i18n/locale-path.ts'

type Entry = Pick<SearchData, 'title' | 'summary' | 'href'>

function inline(text = '') {
    return text
        .replace(/\s+/gu, ' ')
        .trim()
        .replace(/[\\[\]<>*_!`]/g, '\\$&')
}

export function buildArticleDirectory(articles: readonly Entry[], site: URL) {
    const lines = [
        '# HEAP-FORGE',
        '',
        '> 개발 과정에서 얻은 기술 기록과 실험을 공개하는 블로그입니다.',
        '',
        '## Navigation',
        '',
        `- [문서 목록](${site.origin}/ko/docs)`,
        `- [Article index](${site.origin}/en/docs)`,
        `- [블로그 소개](${site.origin}/ko/about)`,
        `- [Sitemap](${site.origin}/sitemap.xml)`,
        '',
        '## Articles',
        '',
    ]
    const seen = new Set<string>()
    for (const { href, title, summary } of articles) {
        // Only link canonical article paths, never raw Markdown or upstream URLs.
        if (!/^\/docs\/[\p{L}\p{M}\p{N}._~/-]+$/u.test(href)) continue
        const segments = href.slice(6).split('/')
        if (segments.some((part) => !part || part === '.' || part === '..'))
            continue
        if (seen.has(href)) continue
        seen.add(href)
        const url = new URL(canonicalArticlePath(href), site)
        const description = inline(summary)
        lines.push(
            `- [${inline(title) || inline(segments.at(-1))}](${url.href})${description ? `: ${description}` : ''}`
        )
    }
    return lines.join('\n') + '\n'
}
