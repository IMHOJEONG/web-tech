import { notFound, permanentRedirect, redirect } from 'next/navigation'
import { getLocale } from 'next-intl/server'
import {
    isLocale,
    defaultLocale,
    localizePath,
} from '~/shared/i18n/locale-path'
import { cache, Suspense } from 'react'
import { RemoteCodeCopyEnhancer } from '~/feature/code-block/ui/remote-code-copy-enhancer'
import { getRequestObservation } from '~/lib/request-observation'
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

export const getCachedDocByRoutePath = cache(async (routePath: string) => {
    const { measure } = await getRequestObservation()
    return measure('document-load', () => getDocByRoutePath(routePath, measure))
})

export async function DocumentArticle({
    routePath,
    plain = false,
}: {
    routePath: string
    plain?: boolean
}) {
    const { measure, requestId } = await getRequestObservation()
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

    const value = await getLocale()
    const locale = isLocale(value) ? value : defaultLocale
    if (!target) {
        if (plain) redirect(localizePath('/read/missing', locale))
        notFound()
    }
    if (shouldRedirectToCanonicalDocRoute(target, routePath)) {
        const canonical = getDocHref(target)
        permanentRedirect(
            localizePath(plain ? `/read${canonical}` : canonical, locale)
        )
    }

    const renderedArticle = await measure('content-render', () =>
        renderArticleContent(target, {
            codeHighlight: target.contentSource !== 'local',
            components,
        })
    )
    const body =
        renderedArticle.mode === 'html' ? (
            <div
                dangerouslySetInnerHTML={{ __html: renderedArticle.content }}
            />
        ) : (
            renderedArticle.content
        )

    if (plain) {
        return (
            <ArticleContentLayout
                fallbackTitle={
                    renderedArticle.hasTitle ? undefined : target.title
                }
            >
                <article aria-label={target.title} className="mdx-wrapper">
                    {body}
                </article>
                <ArticleStructuredData article={target} locale={locale} plain />
            </ArticleContentLayout>
        )
    }

    const supplementary = (
        <ArticleSupplementary target={target} measure={measure} />
    )

    return (
        <>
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
                            {body}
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
                            {body}
                        </Suspense>
                    )}
                </article>
                <ArticleStructuredData article={target} locale={locale} />
                <ArticleFragmentRestore />
            </ArticleContentLayout>
        </>
    )
}
