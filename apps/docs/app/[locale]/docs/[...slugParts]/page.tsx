import type { Metadata } from 'next'
import { buildArticleMetadata } from '~/lib/localized-metadata'
import {
    DocumentArticle,
    getCachedDocByRoutePath,
} from '~/widgets/article-detail/ui/document-article'
import { NoScriptReading } from '~/shared/ui/no-script-reading'

export async function generateMetadata({
    params,
}: {
    params: Promise<{ slugParts: string[] }>
}): Promise<Metadata> {
    const { slugParts } = await params
    const routePath = slugParts.join('/')
    const target = await getCachedDocByRoutePath(routePath)

    if (!target) {
        return {}
    }

    return buildArticleMetadata(target)
}

export default async function Page({
    params,
}: {
    params: Promise<{ slugParts: string[] }>
}) {
    const { slugParts } = await params
    return (
        <>
            <NoScriptReading
                path={'/docs/' + slugParts.map(encodeURIComponent).join('/')}
            />
            <DocumentArticle routePath={slugParts.join('/')} />
        </>
    )
}
