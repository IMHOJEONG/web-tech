import { NoScriptReading } from '~/shared/ui/no-script-reading'
import { CategoryIndexResults } from '~/widgets/category-browser/ui/category-index-results'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { buildPageMetadata } from '~/lib/localized-metadata'
import { Suspense } from 'react'
import { CategoryIndexPending } from '~/widgets/category-browser/ui/category-pending'

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('metadata.pages.category')

    return buildPageMetadata({
        pathname: '/category',
        title: t('title'),
        description: t('description'),
        ogTitle: t('ogTitle'),
        ogDescription: t('ogDescription'),
    })
}

export default function Page() {
    return (
        <>
            <NoScriptReading path="/category" />
            <Suspense fallback={<CategoryIndexPending />}>
                <CategoryIndexResults />
            </Suspense>
        </>
    )
}
