import { cache } from 'react'
import { getSearchDataWithAvailability } from '~/lib/get-search-data'

// Metadata and results must see the same list, even on an upstream failure.
export const loadDocsIndex = cache((keyword?: string) =>
    getSearchDataWithAvailability(keyword, {
        observeRequest: true,
        suggestOnMiss: true,
    })
)
