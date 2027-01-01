import { Languages } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { cn } from '@web-tech/ui/lib/utils'

export function ArticleLanguageNote({
    context = 'list',
    className,
}: {
    context?: 'list' | 'article'
    className?: string
}) {
    const locale = useLocale()
    const t = useTranslations('common.articleLanguage')
    if (locale !== 'en') return null

    return (
        <p
            data-testid="article-language-note"
            data-reading-secondary={context === 'article' || undefined}
            className={cn(
                'flex min-w-0 items-start gap-2 text-sm leading-5 text-on-surface-variant',
                className
            )}
        >
            <Languages aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{t(context)}</span>
        </p>
    )
}
