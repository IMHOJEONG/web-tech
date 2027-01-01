import { CategoryIndexIntro, CategoryMainIntro } from './category-intro'
import { useTranslations } from 'next-intl'
import { ArticleLanguageNote } from '~/shared/ui/article-language-note'
import { cn } from '@web-tech/ui/lib/utils'
import type { CategoryItemConfig } from '~/entities/category/model/category.types'
import { MainContent } from '~/shared/ui/main-content'
import { PendingStatus } from '~/shared/ui/pending-status'
import { SkeletonBlock } from '~/shared/ui/skeleton-block'

type PendingTopic = Pick<CategoryItemConfig, 'title' | 'summaryKey'>
type CategoryPendingProps =
    | { level: 'index'; categoryTitle?: never; topic?: never }
    | { level: 'main'; categoryTitle: string; topic?: never }
    | { level: 'sub'; categoryTitle?: never; topic: PendingTopic }

export function CategoryPending({
    level,
    categoryTitle,
    topic,
}: CategoryPendingProps) {
    const t = useTranslations('category')
    return (
        <MainContent
            aria-busy="true"
            data-testid="content-pending"
            data-page-pending={`category-${level}`}
            className={cn(
                'docs-shell sm:px-6 lg:px-8',
                level === 'sub' && 'px-4',
                level === 'sub'
                    ? 'py-10 sm:py-12'
                    : level === 'index'
                      ? 'py-6 sm:py-10'
                      : 'py-4 sm:py-10'
            )}
        >
            <PendingStatus />
            <div className={level === 'main' ? 'space-y-5' : 'space-y-8'}>
                {level === 'index' ? (
                    <CategoryIndexIntro pending />
                ) : level === 'main' ? (
                    <CategoryMainIntro categoryTitle={categoryTitle} />
                ) : (
                    <section className="ds-panel p-6 sm:p-8">
                        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(220px,0.8fr)]">
                            <div className="space-y-4">
                                <SkeletonBlock className="h-4 w-24" />
                                <h1 className="text-3xl font-extrabold tracking-tight text-on-surface sm:text-4xl">
                                    {t('sub.title', { topic: topic.title })}
                                </h1>
                                <p className="text-sm leading-7 text-on-surface-variant sm:text-base">
                                    {t(`summaries.${topic.summaryKey}`)}
                                </p>
                            </div>
                            <div
                                aria-hidden="true"
                                className="grid gap-3 motion-safe:animate-pulse sm:grid-cols-2 lg:grid-cols-1"
                            >
                                {[0, 1].map((i) => (
                                    <div
                                        key={i}
                                        className="ds-panel-muted px-4 py-4"
                                    >
                                        <SkeletonBlock className="h-4 w-20" />
                                        <SkeletonBlock className="mt-2 h-8 w-3/4" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}
                <section
                    className="space-y-4"
                    data-skeleton-anchor="category-results"
                >
                    {level !== 'main' && (
                        <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-on-surface/75">
                                {t(
                                    level === 'index'
                                        ? 'index.groupsLabel'
                                        : 'sub.documentsLabel'
                                )}
                            </p>
                            <h2 className="text-2xl font-bold tracking-tight text-on-surface">
                                {t(
                                    level === 'index'
                                        ? 'index.groupsTitle'
                                        : 'sub.documentsTitle'
                                )}
                            </h2>
                            {level === 'sub' && <ArticleLanguageNote pending />}
                        </div>
                    )}
                    <div
                        aria-hidden="true"
                        className={cn(
                            'grid motion-safe:animate-pulse md:grid-cols-2',
                            level === 'main' ? 'gap-3' : 'gap-5',
                            level === 'index'
                                ? 'xl:grid-cols-4'
                                : 'items-start xl:grid-cols-3'
                        )}
                    >
                        {(level === 'index' ? [0, 1, 2, 3] : [0, 1, 2]).map(
                            (i) => (
                                <div
                                    key={i}
                                    className="ds-card space-y-4 bg-surface-container-lowest p-4"
                                >
                                    <SkeletonBlock
                                        className={
                                            level === 'index'
                                                ? 'h-9 w-3/4 rounded-lg'
                                                : level === 'sub'
                                                  ? 'aspect-square w-full rounded-2xl'
                                                  : 'h-7 w-3/4'
                                        }
                                    />
                                    {level === 'sub' && (
                                        <SkeletonBlock className="h-7 w-3/4" />
                                    )}
                                    <SkeletonBlock className="h-12 w-full" />
                                    <div className="space-y-3 border-t border-outline-variant pt-3">
                                        <SkeletonBlock className="h-7 w-24" />
                                        {level === 'index' && (
                                            <SkeletonBlock className="h-24 w-full" />
                                        )}
                                    </div>
                                </div>
                            )
                        )}
                    </div>
                </section>
            </div>
        </MainContent>
    )
}

export function CategoryIndexPending() {
    return <CategoryPending level="index" />
}
export function CategoryMainPending({
    categoryTitle,
}: {
    categoryTitle: string
}) {
    return <CategoryPending level="main" categoryTitle={categoryTitle} />
}
export function CategorySubPending({ topic }: { topic: PendingTopic }) {
    return <CategoryPending level="sub" topic={topic} />
}
