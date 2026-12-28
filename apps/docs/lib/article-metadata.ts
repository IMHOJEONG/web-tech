import type { Metadata as NextMetadata } from 'next'
import type { Metadata as Article } from '~/lib/get-document'
import { getDocHref } from './get-doc-route.ts'
import { canonicalArticlePath } from '../shared/i18n/locale-path.ts'
import { getArticleOgImageUrl } from './article-sharing.ts'
import { getMetadataBase, toAbsoluteSiteUrl } from './seo.ts'

export function buildArticleMetadata(
    article: Pick<
        Partial<Article>,
        | 'authorName'
        | 'date'
        | 'fileName'
        | 'markdownPath'
        | 'slug'
        | 'summary'
        | 'tags'
        | 'thumbnail'
        | 'title'
        | 'topicLabel'
        | 'updatedAt'
    >,
    siteUrl = getMetadataBase()
): NextMetadata {
    const canonicalPath = canonicalArticlePath(getDocHref(article))
    const canonicalUrl = toAbsoluteSiteUrl(canonicalPath, siteUrl)
    const title = article.title ?? 'HeapForge 문서'
    const description =
        article.summary ?? 'HeapForge에서 정리한 기술 문서입니다.'
    const imageUrl = getArticleOgImageUrl(article, siteUrl)

    return {
        title,
        description,
        alternates: {
            canonical: canonicalUrl,
        },
        authors: article.authorName ? [{ name: article.authorName }] : [],
        keywords: article.tags ? [...article.tags] : undefined,
        openGraph: {
            type: 'article',
            title,
            description,
            url: canonicalUrl,
            images: [{ url: imageUrl, width: 1200, height: 630, alt: title }],
            publishedTime: article.date,
            modifiedTime: article.updatedAt ?? article.date,
            authors: article.authorName ? [article.authorName] : undefined,
            tags: article.tags ? [...article.tags] : undefined,
            section: article.topicLabel,
        },
        twitter: {
            card: 'summary_large_image',
            title,
            description,
            images: [imageUrl],
        },
    }
}
