import { getContentDeliveryMode } from '~/lib/content-delivery-mode'
import { getSearchData } from '~/lib/get-search-data'
import { buildArticleDirectory } from '~/lib/article-directory'
import { getMetadataBase } from '~/lib/seo'

export async function GET() {
    if (getContentDeliveryMode() === 'synthetic-preview') {
        return new Response(null, {
            status: 404,
            headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
        })
    }

    const articles = await getSearchData()
    return new Response(buildArticleDirectory(articles, getMetadataBase()), {
        headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'X-Content-Type-Options': 'nosniff',
        },
    })
}
