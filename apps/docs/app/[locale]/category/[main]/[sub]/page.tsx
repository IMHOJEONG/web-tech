import { NoScriptReading } from '~/shared/ui/no-script-reading'
import { CategorySubResults } from '~/widgets/category-browser/ui/category-sub-results'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { getCategoryTopic } from '~/entities/category/model/category'
import { buildPageMetadata } from '~/lib/localized-metadata'
import { Suspense } from 'react'
import { CategorySubPending } from '~/widgets/category-browser/ui/category-pending'

export async function generateMetadata({
    params,
}: {
    params: Promise<{ main: string; sub: string }>
}): Promise<Metadata> {
    const { main, sub } = await params
    const match = getCategoryTopic(main, sub)
    if (!match) notFound()
    const t = await getTranslations()
    const title = t('metadata.pages.categorySub.title', {
        category: match.category.title,
        topic: match.topic.title,
    })

    return buildPageMetadata({
        pathname: `/category/${main}/${sub}`,
        title,
        description: t(`category.summaries.${match.topic.summaryKey}`),
    })
}

export default async function Page(props: {
    params: Promise<{ main: string; sub: string }>
}) {
    const { main, sub } = await props.params
    const match = getCategoryTopic(main, sub)
    if (!match) notFound()
    return (
        <>
            <NoScriptReading
                path={
                    '/category/' +
                    encodeURIComponent(main) +
                    '/' +
                    encodeURIComponent(sub)
                }
            />
            <Suspense fallback={<CategorySubPending topic={match.topic} />}>
                <CategorySubResults main={main} sub={sub} />
            </Suspense>
        </>
    )
}
