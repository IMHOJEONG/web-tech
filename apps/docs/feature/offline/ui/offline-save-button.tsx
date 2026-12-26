'use client'

import { useLocale, useTranslations } from 'next-intl'
import { getOfflineErrorMessageKey } from '../model/offline-error'
import { useOfflineSave } from '../model/use-offline-save'
import { OfflineErrorDetails } from './offline-error-details'

export function OfflineSaveButton({
    path,
    title,
    revision,
}: {
    path: string
    title: string
    revision: string
}) {
    const t = useTranslations('offline')
    const locale = useLocale() === 'en' ? 'en' : 'ko'
    const { sectionRef, supported, articleReady, savedCopy, status, save } =
        useOfflineSave({
            path,
            title,
            locale,
            revision,
        })
    const busy = status.kind === 'saving'
    const failure = status.kind === 'failed' ? status.failure : null
    let message = ''
    if (failure) {
        message = t(
            failure.stage === 'storage-confirmation'
                ? 'responseError'
                : getOfflineErrorMessageKey(failure.code)
        )
    } else if (supported && !articleReady && !busy) {
        message = t('preparing')
    } else if (status.kind === 'saved') {
        message = status.missingImages
            ? t('partial', { count: status.missingImages })
            : t('saved')
    } else if (savedCopy && !busy) {
        if (!savedCopy.revision) message = t('versionUnknown')
        else
            message =
                savedCopy.revision === revision
                    ? t('versionMatches')
                    : t('versionDiffers')
    }

    return (
        <section
            ref={sectionRef}
            className="mt-8 border-t border-outline-variant pt-4 text-sm"
            aria-label={t('label')}
        >
            <div className="flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    onClick={save}
                    disabled={!supported || !articleReady || busy}
                    className="ds-focus-ring min-h-11 rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 font-medium text-on-surface transition-colors hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {busy ? t('saving') : savedCopy ? t('update') : t('save')}
                </button>
                <a
                    href={`/offline.html?lang=${locale}`}
                    className="ds-focus-ring inline-flex min-h-11 items-center rounded-md underline underline-offset-4"
                >
                    {t('library')}
                </a>
            </div>
            <p className="mt-2 text-on-surface-variant">{t('notice')}</p>
            <p
                role="status"
                aria-live="polite"
                className="mt-1 text-on-surface-variant"
                data-offline-error-code={failure?.code}
                data-offline-error-stage={failure?.stage}
            >
                {message}
            </p>
            {failure && <OfflineErrorDetails failure={failure} />}
        </section>
    )
}
