import { cache } from 'react'
import { RECOMMENDED_SEARCH_TERMS } from '~/lib/docs-search-page-state'
import { getSearchDataWithAvailability } from '~/lib/get-search-data'

// Metadata and results must see the same list, even on an upstream failure.
export const loadDocsIndex = cache((keyword?: string) =>
    getSearchDataWithAvailability(keyword, {
        observeRequest: true,
        suggestOnMiss: true,
        recommendationTerms: RECOMMENDED_SEARCH_TERMS,
    })
)
