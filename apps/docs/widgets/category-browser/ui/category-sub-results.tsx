import { ArticleLanguageNote } from '~/shared/ui/article-language-note'
import { notFound } from 'next/navigation'
import { MainContent } from '~/shared/ui/main-content'
import { getTranslations } from 'next-intl/server'
import { getCategoryTopic } from '~/entities/category/model/category'
import { CategoryDocumentCard } from '~/entities/category/ui/category-document-card'
import { getSubCategoryData } from '~/lib/get-category'

export async function CategorySubResults({
    main,
    sub,
}: {
    main: string
    sub: string
}) {
    const match = getCategoryTopic(main, sub)
    if (!match) notFound()
    const t = await getTranslations('category')
    const data = await getSubCategoryData(main, sub)
    const latestDoc = data[0]

    return (
        <MainContent className="docs-shell px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
            <div className="space-y-8">
                <section className="ds-panel p-6 sm:p-8">
                    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(220px,0.8fr)]">
                        <div className="space-y-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-on-surface/75">
                                {match.category.title} / {match.topic.title}
                            </p>
                            <h1 className="text-3xl font-extrabold tracking-tight text-on-surface sm:text-4xl">
                                {t('sub.title', { topic: match.topic.title })}
                            </h1>
                            <p className="text-sm leading-7 text-on-surface-variant sm:text-base">
                                {t(`summaries.${match.topic.summaryKey}`)}
                            </p>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                            <div className="ds-panel-muted px-4 py-4">
                                <p className="text-xs uppercase tracking-[0.18em] text-on-surface/75">
                                    {t('documentCountLabel')}
                                </p>
                                <p className="mt-2 text-2xl font-bold text-on-surface">
                                    {data.length}
                                </p>
                            </div>
                            <div className="ds-panel-muted px-4 py-4">
                                <p className="text-xs uppercase tracking-[0.18em] text-on-surface/75">
                                    {t('latestUpdate')}
                                </p>
                                <p className="mt-2 text-sm font-medium text-on-surface">
                                    {latestDoc?.title ?? t('emptyLatest')}
                                </p>
                                {latestDoc?.date ? (
                                    <p className="mt-1 text-xs text-on-surface-variant">
                                        {latestDoc.date}
                                    </p>
                                ) : null}
                            </div>
                        </div>
                    </div>
                </section>

                <section className="space-y-4">
                    <div className="space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-on-surface/75">
                            {t('sub.documentsLabel')}
                        </p>
                        <h2 className="text-2xl font-bold tracking-tight text-on-surface">
                            {t('sub.documentsTitle')}
                        </h2>
                        {data.length > 0 && <ArticleLanguageNote />}
                    </div>

                    <div className="grid place-items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
                        {data.map((item) => {
                            return (
                                <CategoryDocumentCard
                                    key={
                                        item.fileName ?? item.slug ?? item.title
                                    }
                                    data={item}
                                />
                            )
                        })}
                    </div>
                </section>
            </div>
        </MainContent>
    )
}
