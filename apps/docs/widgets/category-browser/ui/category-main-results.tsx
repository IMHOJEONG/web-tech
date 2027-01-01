import { CategoryMainIntro } from './category-intro'
import { Link } from '~/shared/i18n/navigation'
import { MainContent } from '~/shared/ui/main-content'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import {
    categoryTree,
    getSubCategories,
} from '~/entities/category/model/category'
import { SubCategoryCard } from '~/entities/category/ui/sub-category-card'
import { getSubCategoryOverview } from '~/lib/get-category'

export async function CategoryMainResults({
    main: mainCategory,
}: {
    main: string
}) {
    const category = categoryTree.find((item) => item.url === mainCategory)
    if (!category) notFound()
    const t = await getTranslations('category')
    const summaries = await getTranslations('category.summaries')
    const subCategories = getSubCategories(mainCategory) ?? []
    const overview = await getSubCategoryOverview(mainCategory)

    return (
        <MainContent className="docs-shell py-4 sm:px-6 sm:py-10 lg:px-8">
            <div className="space-y-5">
                <CategoryMainIntro categoryTitle={category.title} />
                <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {subCategories.map(({ title, url, summaryKey, icon }) => {
                        const sub = overview.find(
                            (item) => item.title === title
                        )

                        return (
                            <Link
                                key={url}
                                href={url}
                                className="ds-card min-w-0 space-y-3 bg-surface-container-lowest p-4 motion-safe:hover:-translate-y-1"
                            >
                                <SubCategoryCard
                                    title={title}
                                    summary={summaries(summaryKey)}
                                    icon={icon}
                                    countLabel={t('documentCount', {
                                        count: sub?.docCount ?? 0,
                                    })}
                                />
                                {sub?.latestTitle ? (
                                    <div className="space-y-1 border-t border-outline-variant pt-3">
                                        <p className="flex flex-wrap justify-between gap-x-2 text-xs text-on-surface-variant">
                                            <span>{t('latestUpdate')}</span>
                                            {sub.latestDate ? (
                                                <span>{sub.latestDate}</span>
                                            ) : null}
                                        </p>
                                        <p className="text-sm font-medium text-on-surface">
                                            {sub.latestTitle}
                                        </p>
                                    </div>
                                ) : null}
                            </Link>
                        )
                    })}
                </section>
            </div>
        </MainContent>
    )
}
