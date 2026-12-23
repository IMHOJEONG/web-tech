import type { MetadataRoute } from 'next'
import { getSiteUrl, toAbsoluteSiteUrl } from '~/lib/seo'
import { getContentDeliveryMode } from '~/lib/content-delivery-mode'

export default function robots(): MetadataRoute.Robots {
    if (getContentDeliveryMode() === 'synthetic-preview')
        return { rules: { userAgent: '*', disallow: '/' } }

    const siteUrl = getSiteUrl()

    return {
        rules: [
            {
                userAgent: '*',
                allow: ['/', '/_next/static/', '/_next/image?'],
                disallow: ['/api/', '/_next/', '/open/'],
            },
        ],
        sitemap: toAbsoluteSiteUrl('/sitemap.xml', siteUrl),
        host: siteUrl.origin,
    }
}
