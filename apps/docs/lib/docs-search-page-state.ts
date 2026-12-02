import type { SearchData } from './get-search-data'

export const RECOMMENDED_SEARCH_TERMS = [
    'React',
    'Astro',
    'Accessibility',
    'V8',
    'Node.js',
    'OS',
] as const

export type DocsSearchPageState =
    | {
          mode: 'limited'
          docs: SearchData[]
      }
    | {
          mode: 'empty-all-docs'
      }
    | {
          mode: 'empty-search'
          keyword: string
      }
    | {
          mode: 'index'
          docs: SearchData[]
      }
    | {
          mode: 'search-results'
          keyword: string
          docs: SearchData[]
      }

export function resolveDocsSearchPageState({
    keyword,
    docs,
    remoteUnavailable = false,
}: {
    keyword: string | undefined
    docs: SearchData[]
    remoteUnavailable?: boolean
}): DocsSearchPageState {
    if (remoteUnavailable) return { mode: 'limited', docs }

    if (keyword) {
        return docs.length
            ? { mode: 'search-results', keyword, docs }
            : { mode: 'empty-search', keyword }
    }

    return docs.length ? { mode: 'index', docs } : { mode: 'empty-all-docs' }
}
