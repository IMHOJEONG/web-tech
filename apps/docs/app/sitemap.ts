import type { MetadataRoute } from 'next'
import {
    categoryTree,
    makeCategoryUrl,
} from '~/entities/category/model/category'
import { getSearchData } from '~/lib/get-search-data'
import { getContentDeliveryMode } from '~/lib/content-delivery-mode'
import {
    canonicalArticlePath,
    locales,
    localizePath,
} from '~/shared/i18n/locale-path'
import {
    getSiteUrl,
    getStaticSitemapEntries,
    toAbsoluteSiteUrl,
} from '~/lib/seo'

// Retry generation even when a transient upstream failure produced a local-only sitemap.
export const revalidate = 300

function toLastModified(date?: string) {
    if (!date) {
        return undefined
    }

    const parsedDate = new Date(date)

    if (Number.isNaN(parsedDate.getTime())) {
        return undefined
    }

    return parsedDate
}

function dedupeSitemapEntries(entries: MetadataRoute.Sitemap) {
    const seenUrls = new Set<string>()

    return entries.filter((entry) => {
        if (seenUrls.has(entry.url)) {
            return false
        }

        seenUrls.add(entry.url)
        return true
    })
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    if (getContentDeliveryMode() === 'synthetic-preview') return []

    const siteUrl = getSiteUrl()
    const docs = await getSearchData()
    // Topic pages read local category directories, not remote search hits.
    const topics = categoryTree.flatMap((category) =>
        category.sub.flatMap((topic) => {
            const path = makeCategoryUrl([category.url, topic.url])
            const prefix = path.slice(1) + '/'
            return docs.some(
                (doc) =>
                    doc.contentSource === 'local' &&
                    doc.fileName.startsWith(prefix)
            )
                ? [{ url: toAbsoluteSiteUrl(path, siteUrl), priority: 0.75 }]
                : []
        })
    )
    const pages = [...getStaticSitemapEntries(siteUrl), ...topics]
    const pageEntries = pages.flatMap((entry) => {
        const pathname = new URL(entry.url).pathname
        const languages = Object.fromEntries(
            locales.map((locale) => [
                locale,
                toAbsoluteSiteUrl(localizePath(pathname, locale), siteUrl),
            ])
        )
        return locales.map((locale) => ({
            ...entry,
            url: languages[locale]!,
            changeFrequency: 'weekly' as const,
            alternates: { languages },
        }))
    })
    const docEntries = docs.map((doc) => ({
        url: toAbsoluteSiteUrl(canonicalArticlePath(doc.href), siteUrl),
        lastModified: toLastModified(doc.updatedAt) ?? toLastModified(doc.date),
        changeFrequency: 'monthly' as const,
        priority: 0.65,
    }))

    return dedupeSitemapEntries([...pageEntries, ...docEntries])
}
