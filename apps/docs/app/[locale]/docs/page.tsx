import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DocsIndexPending } from '~/widgets/docs-index/ui/docs-index-pending'
import { getTranslations } from 'next-intl/server'
import { buildPageMetadata } from '~/lib/localized-metadata'
import { NoScriptReading } from '~/shared/ui/no-script-reading'
import { DocsResults } from '~/widgets/docs-index/ui/docs-results'
import { getDocsIndexHref } from '~/widgets/docs-index/model/docs-index-controls'
import { getPaginationRange } from '~/widgets/docs-index/model/docs-index-pagination'
import { loadDocsIndex } from '~/widgets/docs-index/model/load-docs-index'
import {
    shouldExcludeDocsIndex,
    resolveDocsIndexRequest,
    type DocsIndexSearchParams,
} from '~/widgets/docs-index/model/docs-index-request'

type Props = {
    searchParams: Promise<DocsIndexSearchParams>
}

export async function generateMetadata({
    searchParams,
}: Props): Promise<Metadata> {
    const t = await getTranslations('metadata.pages.docs')
    const request = resolveDocsIndexRequest(await searchParams)
    const excluded = shouldExcludeDocsIndex(request)
    let pathname = '/docs'
    if (!excluded && request.mode === 'browse' && request.currentPage > 1) {
        const { docs, remoteUnavailable } = await loadDocsIndex(request.keyword)
        // Never choose a new canonical from an incomplete fallback list.
        const page = remoteUnavailable
            ? request.currentPage
            : getPaginationRange({
                  currentPage: request.currentPage,
                  totalCount: docs.length,
              }).page
        pathname = getDocsIndexHref({ controls: request.controls, page })
    }

    const metadata = await buildPageMetadata({
        pathname,
        title: t('title'),
        description: t('description'),
        ogTitle: t('ogTitle'),
        ogDescription: t('ogDescription'),
    })
    if (!excluded) return metadata
    return {
        ...metadata,
        alternates: undefined,
        robots: { index: false, follow: true },
    }
}

export default async function Page({ searchParams }: Props) {
    const request = resolveDocsIndexRequest(await searchParams)
    return (
        <>
            <NoScriptReading
                path={getDocsIndexHref({
                    controls: request.controls,
                    keyword: request.keyword,
                    page:
                        request.mode === 'browse'
                            ? request.currentPage
                            : undefined,
                })}
            />
            <Suspense fallback={<DocsIndexPending request={request} />}>
                <DocsResults request={request} />
            </Suspense>
        </>
    )
}
