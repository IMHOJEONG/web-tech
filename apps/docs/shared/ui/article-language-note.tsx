import { Languages } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { cn } from '@web-tech/ui/lib/utils'

export function ArticleLanguageNote({
    context = 'list',
    pending = false,
    className,
}: {
    context?: 'list' | 'article'
    pending?: boolean
    className?: string
}) {
    const locale = useLocale()
    const t = useTranslations('common.articleLanguage')
    if (locale !== 'en') return null

    return (
        <p
            data-testid={
                pending
                    ? 'article-language-placeholder'
                    : 'article-language-note'
            }
            aria-hidden={pending || undefined}
            data-reading-secondary={context === 'article' || undefined}
            className={cn(
                'flex min-w-0 items-start gap-2 text-sm leading-5 text-on-surface-variant',
                pending && 'invisible',
                className
            )}
        >
            <Languages aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{t(context)}</span>
        </p>
    )
}
