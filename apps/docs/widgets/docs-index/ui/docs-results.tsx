import { DocsEmptyPage } from '~/widgets/docs-index/ui/docs-empty-page'
import {
    RECOMMENDED_SEARCH_TERMS,
    resolveDocsSearchPageState,
} from '~/lib/docs-search-page-state'
import { getSearchDataWithAvailability } from '~/lib/get-search-data'
import { DocsIndex } from '~/widgets/docs-index/ui/docs-index'
import type { DocsIndexRequest } from '../model/docs-index-request'

export async function DocsResults({ request }: { request: DocsIndexRequest }) {
    const result = await getSearchDataWithAvailability(request.keyword, {
        observeRequest: true,
        suggestOnMiss: true,
    })
    const pageState = resolveDocsSearchPageState({
        keyword: request.keyword,
        ...result,
    })

    if (
        pageState.mode === 'empty-all-docs' ||
        pageState.mode === 'empty-search'
    ) {
        return (
            <DocsEmptyPage
                state={pageState}
                suggestions={result.suggestions}
                recommendations={RECOMMENDED_SEARCH_TERMS}
            />
        )
    }

    return (
        <DocsIndex
            request={request}
            docs={pageState.docs}
            limited={pageState.mode === 'limited'}
            recommendations={RECOMMENDED_SEARCH_TERMS}
        />
    )
}
