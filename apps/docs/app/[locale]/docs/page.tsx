import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DocsIndexPending } from '~/widgets/docs-index/ui/docs-index-pending'
import { getTranslations } from 'next-intl/server'
import { buildPageMetadata } from '~/lib/localized-metadata'
import { NoScriptReading } from '~/shared/ui/no-script-reading'
import { DocsResults } from '~/widgets/docs-index/ui/docs-results'
import { getDocsIndexHref } from '~/widgets/docs-index/model/docs-index-controls'
import {
    resolveDocsIndexRequest,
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
