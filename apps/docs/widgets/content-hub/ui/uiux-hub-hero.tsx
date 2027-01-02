import { useTranslations } from 'next-intl'
import { JournalPageHeader } from '~/shared/ui/journal-page-header'

export function UiUxHubHero() {
    const t = useTranslations('uiuxHub.hero')
    return (
        <JournalPageHeader title={t('title')} description={t('description')} />
    )
}
