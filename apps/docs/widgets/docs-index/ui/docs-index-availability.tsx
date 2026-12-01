import { getLocale, getTranslations } from 'next-intl/server'
import { getPathname } from '~/shared/i18n/navigation'
import { getDocsIndexHref } from '../model/docs-index-controls'
import type { DocsIndexRequest } from '../model/docs-index-request'

export async function DocsIndexAvailability({
    request,
    hasResults,
}: {
    request: DocsIndexRequest
    hasResults: boolean
}) {
    const [locale, t] = await Promise.all([
        getLocale(),
        getTranslations('docsIndex.availability'),
    ])
    const href = getDocsIndexHref({
        controls: request.controls,
        keyword: request.keyword,
        page: request.mode === 'browse' ? request.currentPage : undefined,
    })

    return (
        <div
            data-testid="docs-index-availability"
            className="flex min-w-0 flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-xl border border-border bg-surface-container-lowest px-4 py-3"
        >
            <div role="status" className="min-w-0 space-y-1">
                <h3 className="text-sm font-semibold text-on-surface">
                    {t(hasResults ? 'partialTitle' : 'unavailableTitle')}
                </h3>
                <p className="text-sm text-on-surface-variant">
                    {t(
                        hasResults
                            ? 'partialDescription'
                            : 'unavailableDescription'
                    )}
                </p>
            </div>
            <a
                href={getPathname({ locale, href })}
                className="ds-focus-ring inline-flex min-h-11 shrink-0 items-center rounded-full border border-border px-3.5 text-sm font-semibold text-(--docs-interactive-text) transition-colors hover:border-primary/50"
            >
                {t('retry')}
            </a>
        </div>
    )
}
