import { ArticleLanguageNote } from '~/shared/ui/article-language-note'
import type { ArticleContentLayoutProps } from './article-content.types'
import { MainContent } from '~/shared/ui/main-content'
import Toc from '~/widgets/article-toc/ui/toc'
import { filterTocItems } from '~/widgets/article-toc/model/toc-items'
import { getTranslations } from 'next-intl/server'
import { ArticleContentGrid } from './article-content-grid'
import { ArticleSupplementaryBoundary } from './article-supplementary-boundary'
import { ArticleReadingMode } from '~/feature/reading-mode/ui/article-reading-mode'

export async function ArticleContentLayout({
    readingModeKey,
    actions,
    fallbackTitle,
    supplementary,
    toc,
    children,
}: ArticleContentLayoutProps) {
    const t = await getTranslations('articleDetail')
    const common = await getTranslations('common')
    const visibleToc = filterTocItems(toc)
    const Content = readingModeKey ? ArticleReadingMode : MainContent

    return (
        <ArticleContentGrid>
            {visibleToc.length > 0 && (
                <aside
                    data-reading-secondary
                    className="hidden min-w-0 lg:block"
                >
                    <div className="sticky top-[calc(var(--docs-header-height,4.0625rem)+0.6875rem)] min-w-0 py-2 pe-3">
                        <Toc toc={toc} title={t('sidebar.tocTitle')} />
                    </div>
                </aside>
            )}

            <Content
                key={readingModeKey}
                {...(readingModeKey &&
                    visibleToc.length > 0 && {
                        focusToc: (
                            <div className="article-reader-toc">
                                <Toc
                                    toc={toc}
                                    title={t('readingMode.toc')}
                                    inReadingToolbar
                                    defaultOpen={false}
                                    closeOnNavigate
                                    tight
                                />
                            </div>
                        ),
                    })}
                className={
                    visibleToc.length ? 'min-w-0' : 'min-w-0 lg:col-span-2'
                }
            >
                <ArticleLanguageNote context="article" className="mb-4" />
                {fallbackTitle && (
                    <h1 className="mdx-h1 mb-6 font-display text-on-surface">
                        {fallbackTitle}
                    </h1>
                )}
                {visibleToc.length > 0 && (
                    <div
                        data-reading-secondary
                        data-testid="article-mobile-toc"
                        className="mb-6 min-w-0 rounded-xl border border-outline-variant/60 bg-surface-container-lowest px-4 py-1 lg:hidden"
                    >
                        <Toc
                            toc={toc}
                            title={t('sidebar.tocTitle')}
                            defaultOpen={false}
                            closeOnNavigate
                        />
                    </div>
                )}
                {children}
                {actions && <div data-reading-secondary>{actions}</div>}
                {supplementary && (
                    <div data-reading-secondary className="contents">
                        <ArticleSupplementaryBoundary
                            loadingLabel={common('loadingDocuments')}
                        >
                            {supplementary}
                        </ArticleSupplementaryBoundary>
                    </div>
                )}
            </Content>
        </ArticleContentGrid>
    )
}
