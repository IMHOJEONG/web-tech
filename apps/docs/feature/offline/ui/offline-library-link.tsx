'use client'

import { Bookmark } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useOfflineCount } from '../model/use-offline-count'

export function OfflineLibraryLink({
    placement,
}: {
    placement: 'header' | 'drawer'
}) {
    const locale = useLocale() === 'en' ? 'en' : 'ko'
    const t = useTranslations('offline')
    const count = useOfflineCount()
    const label =
        count === undefined ? t('library') : t('libraryCount', { count })
    const compact = placement === 'header'

    // Native navigation also reaches the cached library with the network off.
    return (
        <a
            href={`/offline.html?lang=${locale}`}
            aria-label={label}
            title={compact ? label : undefined}
            className={
                compact
                    ? 'ds-focus-ring relative hidden min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg text-sm font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface sm:inline-flex xl:px-2'
                    : 'ds-focus-ring flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-3 text-base font-medium text-on-surface hover:bg-surface-container'
            }
        >
            <Bookmark
                aria-hidden="true"
                className="size-5 shrink-0 @max-[16rem]/menu:hidden"
                strokeWidth={1.8}
            />
            <span
                className={
                    compact
                        ? 'hidden whitespace-nowrap xl:inline'
                        : 'font-display wrap-anywhere'
                }
            >
                {t('library')}
            </span>
            {count !== undefined && (!compact || count > 0) && (
                <span
                    aria-hidden="true"
                    className={`rounded-full bg-surface-container px-1.5 text-xs font-semibold tabular-nums text-(--docs-interactive-text) ${compact ? 'absolute top-0 right-0 xl:static' : 'ml-auto'}`}
                >
                    {count}
                </span>
            )}
        </a>
    )
}
