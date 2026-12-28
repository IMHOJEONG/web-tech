import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DocsIndexPending } from '~/widgets/docs-index/ui/docs-index-pending'
import { getTranslations } from 'next-intl/server'
import { buildPageMetadata } from '~/lib/localized-metadata'
import { NoScriptReading } from '~/shared/ui/no-script-reading'
import { DocsResults } from '~/widgets/docs-index/ui/docs-results'
import { getDocsIndexHref } from '~/widgets/docs-index/model/docs-index-controls'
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

    const metadata = await buildPageMetadata({
        pathname: '/docs',
        title: t('title'),
        description: t('description'),
        ogTitle: t('ogTitle'),
        ogDescription: t('ogDescription'),
    })
    if (!shouldExcludeDocsIndex(resolveDocsIndexRequest(await searchParams)))
        return metadata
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
