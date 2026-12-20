import type { Metadata } from 'next'
import { NoScriptReading } from '~/shared/ui/no-script-reading'
import { getFilterHref } from '~/widgets/m/model/feed-document'
import { Suspense } from 'react'
import { FeedPending } from '~/widgets/m/ui/feed-pending'
import { getTranslations } from 'next-intl/server'
import { getSortedPostsData } from '~/lib/get-document'
import { buildPageMetadata } from '~/lib/localized-metadata'
import { MainFeed, normalizeFeedFilter } from '~/widgets/m/ui/main-feed'

type Props = {
    searchParams: Promise<{
        topic?: string
    }>
}

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('metadata.pages.feed')

    return buildPageMetadata({
        pathname: '/feed',
        title: t('title'),
        description: t('description'),
        ogTitle: t('ogTitle'),
        ogDescription: t('ogDescription'),
    })
}

export default function Page(props: Props) {
    return (
        <Suspense fallback={<FeedPending />}>
            <FeedResults {...props} />
        </Suspense>
    )
}

async function FeedResults({ searchParams }: Props) {
    const { topic } = await searchParams
    const docs = await getSortedPostsData()
    const activeFilter = normalizeFeedFilter(topic)

    return (
        <>
            <NoScriptReading path={getFilterHref(activeFilter)} />
            <MainFeed docs={docs} activeFilter={activeFilter} />
        </>
    )
}
