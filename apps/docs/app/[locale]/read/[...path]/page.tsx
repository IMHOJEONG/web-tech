import { CategoryIndexResults } from '~/widgets/category-browser/ui/category-index-results'
import { CategoryMainResults } from '~/widgets/category-browser/ui/category-main-results'
import { CategorySubResults } from '~/widgets/category-browser/ui/category-sub-results'
import { RootLandingPage } from '~/widgets/root-landing/ui/root-landing-page'
import { ChannelHubPage } from '~/widgets/content-hub/ui/channel-hub-page'
import { UiUxHubPage } from '~/widgets/content-hub/ui/uiux-hub-page'
import { redirect } from 'next/navigation'
import {
    getCategoryTopic,
    categoryTree,
} from '~/entities/category/model/category'
import { isLocale, defaultLocale } from '~/shared/i18n/locale-path'
import { getSortedPostsData } from '~/lib/get-document'
import { DocumentArticle } from '~/widgets/article-detail/ui/document-article'
import { DocsResults } from '~/widgets/docs-index/ui/docs-results'
import {
    resolveDocsIndexRequest,
    type DocsIndexSearchParams,
} from '~/widgets/docs-index/model/docs-index-request'
import { MainFeed, normalizeFeedFilter } from '~/widgets/m/ui/main-feed'

export const metadata = { robots: { index: false, follow: true } }

// No loading.tsx or Suspense around the reading surface: the first HTML
// must contain the content, not segments that need React's swap script.
export default async function Page({
    params,
    searchParams,
}: {
    params: Promise<{ locale: string; path: string[] }>
    searchParams: Promise<DocsIndexSearchParams & { topic?: string }>
}) {
    const {
        locale,
        path: [section, ...slugParts],
    } = await params
    const missing =
        '/' + (isLocale(locale) ? locale : defaultLocale) + '/read/missing'
    if (section === 'docs') {
        if (slugParts.length)
            return <DocumentArticle routePath={slugParts.join('/')} plain />
        return (
            <DocsResults
                request={resolveDocsIndexRequest(await searchParams)}
            />
        )
    }
    if (section === 'category') {
        const [main, sub] = slugParts
        if (!main) return <CategoryIndexResults />
        if (!categoryTree.some((item) => item.url === main)) redirect(missing)
        if (!sub) return <CategoryMainResults main={main} />
        if (slugParts.length === 2 && getCategoryTopic(main, sub))
            return <CategorySubResults main={main} sub={sub} />
    }
    if (slugParts.length) redirect(missing)
    if (section === 'home') return <RootLandingPage plain />
    if (section === 'web' || section === 'mobile')
        return (
            <ChannelHubPage
                channel={section}
                searchParams={searchParams}
                plain
            />
        )
    if (section === 'ui-ux') return <UiUxHubPage />
    if (section === 'feed')
        return (
            <MainFeed
                docs={await getSortedPostsData()}
                activeFilter={normalizeFeedFilter((await searchParams).topic)}
            />
        )
    redirect(missing)
}
