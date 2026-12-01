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
}: {
    keyword: string | undefined
    docs: SearchData[]
}): DocsSearchPageState {
    if (keyword) {
        return docs.length
            ? { mode: 'search-results', keyword, docs }
            : { mode: 'empty-search', keyword }
    }

    return docs.length ? { mode: 'index', docs } : { mode: 'empty-all-docs' }
}
