import { getLocale } from 'next-intl/server'
import { isLocale } from '~/shared/i18n/locale-path'

// Only the browser's native noscript parser follows this same-origin URL.
export async function NoScriptReading({ path }: { path: string }) {
    const locale = await getLocale()
    if (!isLocale(locale)) return null
    const href = '/' + locale + '/read' + path
    return (
        <noscript>
            <meta httpEquiv="refresh" content={'0;url=' + href} />
            <a href={href}>
                {locale === 'ko' ? 'HTML로 읽기' : 'Read as HTML'}
            </a>
        </noscript>
    )
}
