import { ArticleLanguageNote } from '~/shared/ui/article-language-note'
import { useTranslations } from 'next-intl'
import type { SearchData } from '~/lib/get-search-data'
import { Link } from '~/shared/i18n/navigation'

export function DocsIndexSuggestions({
    docs,
    reason,
}: {
    docs: SearchData[]
    reason: 'recent' | 'outsideFilters'
}) {
    const t = useTranslations('docsIndex.emptyFiltered')
    if (!docs.length) return null
    return (
        <section
            aria-labelledby="docs-suggestions-title"
            data-testid="docs-index-suggestions"
            className="min-w-0 space-y-2 text-left"
        >
            <h2
                id="docs-suggestions-title"
                className="text-base font-semibold text-on-surface"
            >
                {t(reason)}
            </h2>
            <ArticleLanguageNote />
            <ul className="divide-y divide-border">
                {docs.map((doc) => (
                    <li key={doc.href}>
                        <Link
                            href={doc.href}
                            className="ds-focus-ring flex min-h-11 items-center rounded-md py-2 text-sm text-(--docs-interactive-text) [overflow-wrap:anywhere] hover:underline"
                        >
                            {doc.title || doc.slug}
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    )
}
