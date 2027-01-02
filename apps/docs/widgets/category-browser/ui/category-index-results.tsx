import { CategoryIndexIntro } from './category-intro'
import { Link } from '~/shared/i18n/navigation'
import { MainContent } from '~/shared/ui/main-content'
import { getTranslations } from 'next-intl/server'
import {
    categoryTree,
    makeCategoryUrl,
} from '~/entities/category/model/category'
import { MainCategoryCard } from '~/entities/category/ui/main-category-card'
import { getMainCategoryOverview } from '~/lib/get-category'

export async function CategoryIndexResults() {
    const t = await getTranslations('category')
    const summaries = await getTranslations('category.summaries')
    const mainCategories = categoryTree.map((category) => ({
        ...category,
        href: makeCategoryUrl([category.url]),
    }))
    const categoryOverview = await getMainCategoryOverview()

    return (
        <MainContent className="docs-shell py-6 sm:px-6 sm:py-10 lg:px-8">
            <div className="space-y-8">
                <CategoryIndexIntro />

                <section className="space-y-4">
                    <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-on-surface/75">
                            {t('index.groupsLabel')}
                        </p>
                        <h2 className="text-2xl font-bold tracking-tight text-on-surface">
                            {t('index.groupsTitle')}
                        </h2>
                    </div>

                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
                        {mainCategories.map((category) =>
                            (() => {
                                const overview = categoryOverview.find(
                                    (item) => item.url === category.url
                                )

                                return (
                                    <Link
                                        key={category.href}
                                        href={category.href}
                                        className="ds-card min-w-0 bg-surface-container-lowest p-4 [overflow-wrap:anywhere] motion-safe:hover:-translate-y-1"
                                    >
                                        <MainCategoryCard
                                            title={category.title}
                                            summary={summaries(
                                                category.summaryKey
                                            )}
                                            icon={category.icon}
                                        />
                                        <div className="mt-3 border-t border-outline-variant pt-3">
                                            <div className="flex flex-wrap items-center gap-2">
                                                {category.sub.map((topic) => (
                                                    <span
                                                        key={topic.url}
                                                        className="ds-chip-muted px-2.5 py-1 text-xs normal-case tracking-normal"
                                                    >
                                                        {topic.title}
                                                    </span>
                                                ))}
                                                <span className="ml-auto text-xs font-medium text-on-surface-variant">
                                                    {t('documentCount', {
                                                        count:
                                                            overview?.docCount ??
                                                            0,
                                                    })}
                                                </span>
                                            </div>
                                            {overview?.latestTitle ? (
                                                <div className="ds-panel-muted mt-4 px-3 py-3">
                                                    <p className="text-[11px] font-semibold tracking-[0.18em] text-on-surface/75 uppercase">
                                                        {t('latestUpdate')}
                                                    </p>
                                                    <p className="mt-2 text-sm font-medium text-on-surface">
                                                        {overview.latestTitle}
                                                    </p>
                                                    {overview.latestDate ? (
                                                        <p className="mt-1 text-xs text-on-surface-variant">
                                                            {
                                                                overview.latestDate
                                                            }
                                                        </p>
                                                    ) : null}
                                                </div>
                                            ) : null}
                                        </div>
                                    </Link>
                                )
                            })()
                        )}
                    </div>
                </section>
            </div>
        </MainContent>
    )
}
