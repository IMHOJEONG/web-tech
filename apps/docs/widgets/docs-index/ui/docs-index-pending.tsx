import { getTranslations } from 'next-intl/server'
import { ArticleLanguageNote } from '~/shared/ui/article-language-note'
import { MainContent } from '~/shared/ui/main-content'
import { PendingStatus } from '~/shared/ui/pending-status'
import { SkeletonBlock } from '~/shared/ui/skeleton-block'
import type { DocsIndexRequest } from '../model/docs-index-request'
import { DocsSearchPanel } from './docs-search-panel'
import { DocsIndexActiveFilters } from './docs-index-active-filters'
import { DocsIndexControlsBar } from './docs-index-controls-bar'
import {
    docsIndexCardContent,
    docsIndexCardSpacing,
} from './docs-index-card-layout'
import {
    journalPageLayout,
    journalListLayout,
} from '~/shared/ui/journal-layout'

export async function DocsIndexPending({
    request,
}: {
    request: DocsIndexRequest
}) {
    const t = await getTranslations('docsIndex')
    const { keyword, controls } = request
    return (
        <MainContent
            aria-busy="true"
            data-testid="content-pending"
            data-page-pending="docs"
            className={journalPageLayout}
        >
            <PendingStatus />
            <div className="space-y-5">
                <DocsSearchPanel disabled keyword={keyword} />
                <DocsIndexControlsBar controls={controls} keyword={keyword} />
                <DocsIndexActiveFilters controls={controls} keyword={keyword} />
                <section
                    className="space-y-4"
                    data-skeleton-anchor="docs-results"
                >
                    <div>
                        <h2 className="break-keep text-xl font-bold tracking-tight text-on-surface [overflow-wrap:anywhere]">
                            {t(
                                keyword
                                    ? 'search.matchingTitle'
                                    : 'allDocuments.title'
                            )}
                        </h2>
                        <ArticleLanguageNote pending className="mt-2" />
                        {!keyword && (
                            <SkeletonBlock className="mt-2 h-5 w-28" />
                        )}
                    </div>
                    <div
                        aria-hidden="true"
                        className={`${journalListLayout} motion-safe:animate-pulse`}
                    >
                        {[0, 1, 2].map((i) => (
                            <div
                                key={i}
                                className={docsIndexCardSpacing}
                                data-skeleton-anchor="docs-card"
                            >
                                <div className={docsIndexCardContent}>
                                    <SkeletonBlock className="h-4 w-36" />
                                    <SkeletonBlock className="h-12 w-4/5 md:h-7" />
                                    <div className="space-y-2">
                                        <SkeletonBlock className="h-4 w-full" />
                                        <SkeletonBlock className="h-4 w-4/5" />
                                    </div>
                                    <SkeletonBlock className="h-7 w-3/4" />
                                </div>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </MainContent>
    )
}
