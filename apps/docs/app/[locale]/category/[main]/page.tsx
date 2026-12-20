import { NoScriptReading } from '~/shared/ui/no-script-reading'
import { CategoryMainResults } from '~/widgets/category-browser/ui/category-main-results'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { categoryTree } from '~/entities/category/model/category'
import { buildPageMetadata } from '~/lib/localized-metadata'
import { Suspense } from 'react'
import { CategoryMainPending } from '~/widgets/category-browser/ui/category-pending'

export async function generateMetadata({
    params,
}: {
    params: Promise<{ main: string }>
}): Promise<Metadata> {
    const { main } = await params
    const t = await getTranslations('metadata.pages.categoryMain')
    const category = categoryTree.find((item) => item.url === main)
    if (!category) notFound()
    const categoryTitle = category.title

    return buildPageMetadata({
        pathname: `/category/${main}`,
        title: t('title', { category: categoryTitle }),
        description: t('description', { category: categoryTitle }),
        ogTitle: t('ogTitle', { category: categoryTitle }),
        ogDescription: t('ogDescription', { category: categoryTitle }),
    })
}

export default async function Page(props: {
    params: Promise<{ main: string }>
}) {
    const { main } = await props.params
    const category = categoryTree.find((item) => item.url === main)
    if (!category) notFound()
    return (
        <>
            <NoScriptReading path={'/category/' + encodeURIComponent(main)} />
            <Suspense
                fallback={
                    <CategoryMainPending categoryTitle={category.title} />
                }
            >
                <CategoryMainResults main={main} />
            </Suspense>
        </>
    )
}
