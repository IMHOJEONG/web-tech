import { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { getLocale } from 'next-intl/server'
import {
    isLocale,
    defaultLocale,
    localizePath,
} from '~/shared/i18n/locale-path'
import { cache, Suspense } from 'react'
import { RemoteCodeCopyEnhancer } from '~/feature/code-block/ui/remote-code-copy-enhancer'
import { getRequestObservation } from '~/lib/request-observation'
import { buildArticleMetadata } from '~/lib/localized-metadata'
import {
    getDocHref,
    shouldRedirectToCanonicalDocRoute,
} from '~/lib/get-doc-route'
import { getDocByRoutePath } from '~/lib/get-document'
import { renderArticleContent } from '~/lib/render-article-content'
import { components } from '~/mdx-components'
import { ArticleBodySkeleton } from '~/widgets/article-detail/ui/article-body-skeleton'
import { ArticleFragmentRestore } from '~/widgets/article-detail/ui/article-fragment-restore'
import { ArticleContentLayout } from '~/widgets/article-detail/ui/article-content-layout'
import { ArticleSupplementary } from '~/widgets/article-detail/ui/article-supplementary'
import { ArticleStructuredData } from '~/widgets/article-detail/ui/article-structured-data'
import { OfflineSaveButton } from '~/feature/offline/ui/offline-save-button'

const getCachedDocByRoutePath = cache(async (routePath: string) => {
    const { measure } = await getRequestObservation()
    return measure('document-load', () => getDocByRoutePath(routePath, measure))
})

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
    const { measure, requestId } = await getRequestObservation()
    const { slugParts } = await params
    const routePath = slugParts.join('/')
    const target = await measure('document-select', () =>
        getCachedDocByRoutePath(routePath)
    )
    console.info(
        '[docs.document_selection]',
        JSON.stringify({
            requestId,
            source: target?.contentSource ?? (target ? 'local' : 'none'),
            outcome: target ? 'found' : 'missing',
        })
    )

    if (!target) {
        notFound()
    }

    const value = await getLocale()
    const locale = isLocale(value) ? value : defaultLocale
    if (shouldRedirectToCanonicalDocRoute(target, routePath)) {
        permanentRedirect(localizePath(getDocHref(target), locale))
    }

    const renderedArticle = await measure('content-render', () =>
        renderArticleContent(target, {
            codeHighlight: target.contentSource !== 'local',
            components,
        })
    )
    const supplementary = (
        <ArticleSupplementary target={target} measure={measure} />
    )

    return (
        <>
            <ArticleStructuredData article={target} locale={locale} />
            <ArticleContentLayout
                readingModeKey={routePath}
                actions={
                    target.status === 'published' && (
                        <OfflineSaveButton
                            path={localizePath(getDocHref(target), locale)}
                            title={target.title || 'HEAP-FORGE'}
                        />
                    )
                }
                fallbackTitle={
                    renderedArticle.hasTitle ? undefined : target.title
                }
                supplementary={supplementary}
                toc={renderedArticle.toc}
            >
                <article
                    aria-label={target.title}
                    className="mdx-wrapper"
                    data-offline-content
                >
                    {renderedArticle.mode === 'html' ? (
                        <>
                            <div
                                dangerouslySetInnerHTML={{
                                    __html: renderedArticle.content,
                                }}
                            />
                            <RemoteCodeCopyEnhancer />
                        </>
                    ) : (
                        <Suspense
                            fallback={
                                <div data-offline-loading>
                                    <ArticleBodySkeleton />
                                </div>
                            }
                        >
                            {renderedArticle.content}
                        </Suspense>
                    )}
                </article>
                <ArticleFragmentRestore />
            </ArticleContentLayout>
        </>
    )
}
