import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DocsIndexPending } from '~/widgets/docs-index/ui/docs-index-pending'
import { getTranslations } from 'next-intl/server'
import { DocsEmptyPage } from '~/widgets/docs-index/ui/docs-empty-page'
import {
    RECOMMENDED_SEARCH_TERMS,
    resolveDocsSearchPageState,
} from '~/lib/docs-search-page-state'
import { getSearchDataWithAvailability } from '~/lib/get-search-data'
import { buildPageMetadata } from '~/lib/localized-metadata'
import { DocsIndex } from '~/widgets/docs-index/ui/docs-index'
import {
    resolveDocsIndexRequest,
    type DocsIndexRequest,
    type DocsIndexSearchParams,
} from '~/widgets/docs-index/model/docs-index-request'

type Props = {
    searchParams: Promise<DocsIndexSearchParams>
}

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('metadata.pages.docs')

    return buildPageMetadata({
        pathname: '/docs',
        title: t('title'),
        description: t('description'),
        ogTitle: t('ogTitle'),
        ogDescription: t('ogDescription'),
    })
}

export default async function Page({ searchParams }: Props) {
    const request = resolveDocsIndexRequest(await searchParams)
    return (
        <Suspense fallback={<DocsIndexPending request={request} />}>
            <DocsResults request={request} />
        </Suspense>
    )
}

async function DocsResults({ request }: { request: DocsIndexRequest }) {
    const result = await getSearchDataWithAvailability(request.keyword, {
        observeRequest: true,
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
