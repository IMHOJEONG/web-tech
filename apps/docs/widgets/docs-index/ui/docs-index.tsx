import { ArticleLanguageNote } from '~/shared/ui/article-language-note'
import { MainContent } from '~/shared/ui/main-content'
import { getTranslations } from 'next-intl/server'
import type { SearchData } from '~/lib/get-search-data'
import {
    applyDocsIndexControls,
    filterDocsIndexControls,
    suggestDocsOutsideFilters,
} from '../model/docs-index-controls'
import type { DocsIndexRequest } from '../model/docs-index-request'
import {
    ALL_DOCS_PAGE_SIZE,
    getPaginationRange,
} from '../model/docs-index-pagination'
import { DocsIndexCard } from './docs-index-card'
import { DocsIndexControlsBar } from './docs-index-controls-bar'
import { DocsIndexActiveFilters } from './docs-index-active-filters'
import { DocsIndexEmptyState } from './docs-index-empty-state'
import { DocsIndexSuggestions } from './docs-index-suggestions'
import { DocsSearchPanel } from './docs-search-panel'
import { DocsIndexPagination } from './docs-index-pagination'
import { getMotionOrderStyle } from './docs-index-motion'
import { DocsIndexDiscovery } from './docs-index-discovery'
import { DocsIndexAvailability } from './docs-index-availability'
import {
    journalPageLayout,
    journalListLayout,
} from '~/shared/ui/journal-layout'

type DocsIndexProps = {
    docs: SearchData[]
    recommendations: readonly string[]
    request: DocsIndexRequest
    limited?: boolean
}

export async function DocsIndex({
    docs,
    recommendations,
    request,
    limited = false,
}: DocsIndexProps) {
    const t = await getTranslations('docsIndex')
    const { keyword, controls } = request
    const visibleDocs = keyword
        ? filterDocsIndexControls(docs, controls)
        : applyDocsIndexControls(docs, controls)
    const pagination = getPaginationRange({
        currentPage: request.mode === 'browse' ? request.currentPage : 1,
        pageSize: ALL_DOCS_PAGE_SIZE,
        totalCount: visibleDocs.length,
    })
    const resultDocs = keyword
        ? visibleDocs
        : visibleDocs.slice(
              pagination.startIndex,
              pagination.startIndex + pagination.pageSize
          )

    return (
        <MainContent className={`${journalPageLayout} motion-layout`}>
            <div className="space-y-5">
                <DocsSearchPanel keyword={keyword} />
                <DocsIndexControlsBar
                    controls={controls}
                    keyword={keyword}
                    sections={
                        new Set(
                            filterDocsIndexControls(docs, {
                                ...controls,
                                section: 'all',
                            }).map((doc) => doc.section)
                        )
                    }
                    resultCount={visibleDocs.length}
                />
                <DocsIndexActiveFilters controls={controls} keyword={keyword} />
                <section
                    aria-labelledby="docs-index-results-title"
                    data-testid="docs-index-results"
                    className="space-y-4"
                >
                    <div className="min-w-0">
                        <h2
                            id="docs-index-results-title"
                            className="break-keep text-xl font-bold tracking-tight text-on-surface [overflow-wrap:anywhere]"
                        >
                            {t(
                                keyword
                                    ? 'search.matchingTitle'
                                    : 'allDocuments.title'
                            )}
                        </h2>
                        {resultDocs.length > 0 && (
                            <ArticleLanguageNote className="mt-2" />
                        )}
                        {!keyword && (!limited || visibleDocs.length > 0) && (
                            <p className="mt-2 text-sm text-on-surface-variant">
                                {t('allDocuments.pageSummary', {
                                    start: pagination.rangeStart,
                                    end: pagination.rangeEnd,
                                    total: visibleDocs.length,
                                })}
                            </p>
                        )}
                    </div>
                    {limited && (
                        <DocsIndexAvailability
                            request={request}
                            hasResults={visibleDocs.length > 0}
                        />
                    )}
                    {visibleDocs.length === 0 ? (
                        !limited && (
                            <DocsIndexEmptyState
                                controls={controls}
                                keyword={keyword}
                            />
                        )
                    ) : (
                        <div className={`${journalListLayout} motion-layout`}>
                            {resultDocs.map((doc, index) => (
                                <DocsIndexCard
                                    key={doc.id}
                                    doc={doc}
                                    keyword={keyword}
                                    className="motion-reveal"
                                    style={getMotionOrderStyle(index)}
                                />
                            ))}
                        </div>
                    )}
                    {!keyword && (!limited || visibleDocs.length > 0) && (
                        <DocsIndexPagination
                            pagination={pagination}
                            controls={controls}
                        />
                    )}
                </section>
                {!limited && visibleDocs.length === 0 && (
                    <DocsIndexSuggestions
                        docs={suggestDocsOutsideFilters(docs, controls)}
                        reason="outsideFilters"
                    />
                )}
                <DocsIndexDiscovery
                    docs={docs}
                    controls={controls}
                    keyword={keyword}
                    recommendations={recommendations}
                />
            </div>
        </MainContent>
    )
}
