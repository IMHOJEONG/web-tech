import { NoScriptReading } from '~/shared/ui/no-script-reading'
import { CategorySubResults } from '~/widgets/category-browser/ui/category-sub-results'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { getCategoryTopic } from '~/entities/category/model/category'
import { buildPageMetadata } from '~/lib/localized-metadata'
import { Suspense } from 'react'
import { CategorySubPending } from '~/widgets/category-browser/ui/category-pending'

function findCategoryLabels(main: string, sub: string) {
    const match = getCategoryTopic(main, sub)

    if (!match) notFound()

    return {
        categoryTitle: match.category.title,
        topicTitle: match.topic.title,
    }
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ main: string; sub: string }>
}): Promise<Metadata> {
    const { main, sub } = await params
    const t = await getTranslations('metadata.pages.categorySub')
    const { categoryTitle, topicTitle } = findCategoryLabels(main, sub)

    return buildPageMetadata({
        pathname: `/category/${main}/${sub}`,
        title: t('title', { category: categoryTitle, topic: topicTitle }),
        description: t('description', {
            category: categoryTitle,
            topic: topicTitle,
        }),
        ogTitle: t('ogTitle', {
            category: categoryTitle,
            topic: topicTitle,
        }),
        ogDescription: t('ogDescription', {
            category: categoryTitle,
            topic: topicTitle,
        }),
    })
}

export default async function Page(props: {
    params: Promise<{ main: string; sub: string }>
}) {
    const { main, sub } = await props.params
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
            <Suspense fallback={<CategorySubPending />}>
                <CategorySubResults main={main} sub={sub} />
            </Suspense>
        </>
    )
}
