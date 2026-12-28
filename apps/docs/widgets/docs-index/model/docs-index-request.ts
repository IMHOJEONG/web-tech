import {
    firstSearchParam,
    normalizeSearchQuery,
} from '../../../shared/lib/search-query.ts'
import {
    resolveDocsIndexControls,
    type DocsIndexControls,
} from './docs-index-controls.ts'

export type DocsIndexSearchParams = Partial<
    Record<
        'page' | 'q' | 'section' | 'sort' | 'tag' | 'collection',
        string | string[]
    >
>

export type DocsIndexRequest =
    | {
          mode: 'browse'
          keyword?: never
          currentPage: number
          controls: DocsIndexControls
      }
    | {
          mode: 'search'
          keyword: string
          controls: DocsIndexControls
      }

export function shouldExcludeDocsIndex({
    keyword,
    controls,
}: DocsIndexRequest) {
    return Boolean(
        keyword ||
        controls.section !== 'all' ||
        controls.tag ||
        controls.collection ||
        controls.sort !== 'latest'
    )
}

export function resolveDocsIndexRequest(
    params: DocsIndexSearchParams
): DocsIndexRequest {
    const keyword = normalizeSearchQuery(params.q)
    const controls = resolveDocsIndexControls({
        section: firstSearchParam(params.section),
        sort: firstSearchParam(params.sort),
        tag: firstSearchParam(params.tag),
        collection: firstSearchParam(params.collection),
    })

    if (keyword) {
        return {
            mode: 'search',
            keyword,
            controls: { ...controls, sort: 'latest' },
        }
    }

    const page = Number.parseInt(firstSearchParam(params.page) ?? '', 10)
    return {
        mode: 'browse',
        currentPage: Number.isFinite(page) && page >= 1 ? page : 1,
        controls,
    }
}
