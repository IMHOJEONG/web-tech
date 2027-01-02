import { useLocale, useTranslations } from 'next-intl'
import { DocumentSearchForm } from '~/feature/search/ui/document-search-form'
import { formatSearchKeyword } from '~/feature/search/lib/format-search-keyword'
import { JournalPageHeader } from '~/shared/ui/journal-page-header'
import {
    isLocale,
    defaultLocale,
    localizePath,
} from '~/shared/i18n/locale-path'

type DocsSearchPanelProps = {
    keyword?: string
    disabled?: boolean
}

export function DocsIndexSearchForm({
    keyword,
    disabled,
}: DocsSearchPanelProps) {
    const locale = useLocale()
    const commonT = useTranslations('common')
    const t = useTranslations('docsIndex')
    const mode = keyword ? 'search' : 'index'
    return (
        <DocumentSearchForm
            key={keyword ?? ''}
            keyword={keyword}
            disabled={disabled}
            label={commonT('documentIndexSearch')}
            action={localizePath(
                '/docs',
                isLocale(locale) ? locale : defaultLocale
            )}
            placeholder={t(`${mode}.placeholder`)}
            submitLabel={t(`${mode}.submit`)}
        />
    )
}

export function DocsSearchPanel(props: DocsSearchPanelProps) {
    const { keyword } = props
    const t = useTranslations('docsIndex')
    const mode = keyword ? 'search' : 'index'
    return (
        <section className="motion-layout max-w-full">
            <JournalPageHeader
                eyebrow={t(`${mode}.eyebrow`)}
                title={
                    keyword
                        ? t('search.title', {
                              keyword: formatSearchKeyword(keyword),
                          })
                        : t('index.title')
                }
                trailing={<DocsIndexSearchForm {...props} />}
            />
        </section>
    )
}
