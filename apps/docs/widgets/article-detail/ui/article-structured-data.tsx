import {
    buildArticleJsonLd,
    serializeJsonLd,
    type ArticleSharingSource,
} from '~/lib/article-sharing'
import { getTranslations } from 'next-intl/server'
import { localizePath, type AppLocale } from '~/shared/i18n/locale-path'
import { getMetadataBase } from '~/lib/seo'

export async function ArticleStructuredData({
    article,
    locale,
    plain = false,
}: {
    article: ArticleSharingSource
    locale: AppLocale
    plain?: boolean
}) {
    const t = await getTranslations({ locale, namespace: 'about.profile' })
    const data = buildArticleJsonLd(
        article,
        locale,
        getMetadataBase(),
        t('name')
    )
    return (
        <>
            {data.author && (
                <p className="mt-6 text-sm text-on-surface-variant">
                    {data.author.url ? (
                        <a
                            href={localizePath('/about', locale)}
                            rel="author"
                            className="underline underline-offset-4"
                        >
                            {data.author.name}
                        </a>
                    ) : (
                        data.author.name
                    )}
                    {data.datePublished && (
                        <>
                            {' '}
                            ·{' '}
                            <time dateTime={data.datePublished}>
                                {data.datePublished.slice(0, 10)}
                            </time>
                        </>
                    )}
                </p>
            )}
            {!plain && (
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
                />
            )}
        </>
    )
}
