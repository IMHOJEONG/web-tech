import { useTranslations } from 'next-intl'
import {
    categoryTree,
    makeCategoryUrl,
} from '~/entities/category/model/category'
import { Link } from '~/shared/i18n/navigation'

const shortcutStyle =
    'ds-card flex min-h-12 items-center gap-2 bg-surface-container-lowest px-3 py-2 text-sm font-semibold text-on-surface'
const topics = categoryTree.flatMap((group) =>
    group.sub.map((topic) => ({
        ...topic,
        group: group.title,
        href: makeCategoryUrl([group.url, topic.url]),
    }))
)

export function CategoryIndexIntro({ pending = false }: { pending?: boolean }) {
    const t = useTranslations('category.index')
    return (
        <section className="space-y-5">
            <h1 className="text-3xl font-extrabold tracking-tight text-on-surface sm:text-4xl">
                {t('title')}
            </h1>
            <div className="@container space-y-3">
                <h2 className="text-lg font-semibold tracking-tight text-on-surface">
                    {t('topicsTitle')}
                </h2>
                <div
                    className="grid gap-2 @min-[18rem]:grid-cols-2 @min-[28rem]:grid-cols-3 @min-[56rem]:grid-cols-6"
                    aria-hidden={pending || undefined}
                >
                    {topics.map(({ title, href, group, icon: Icon }) => {
                        const content = (
                            <>
                                <Icon
                                    aria-hidden
                                    className="size-4 shrink-0 text-(--docs-interactive-text)"
                                />
                                <span className="min-w-0 [overflow-wrap:anywhere]">
                                    {title}
                                </span>
                            </>
                        )
                        return pending ? (
                            <div
                                key={href}
                                className={shortcutStyle + ' [&>*]:invisible'}
                            >
                                {content}
                            </div>
                        ) : (
                            <Link
                                key={href}
                                href={href}
                                className={shortcutStyle}
                            >
                                {content}
                                <span className="sr-only"> ({group})</span>
                            </Link>
                        )
                    })}
                </div>
            </div>
        </section>
    )
}

export function CategoryMainIntro({
    categoryTitle,
}: {
    categoryTitle: string
}) {
    const t = useTranslations('category.main')
    return (
        <section className="space-y-1">
            <p className="text-sm font-semibold text-(--docs-interactive-text) [overflow-wrap:anywhere]">
                {categoryTitle}
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight text-on-surface sm:text-4xl">
                {t('title')}
            </h1>
        </section>
    )
}
