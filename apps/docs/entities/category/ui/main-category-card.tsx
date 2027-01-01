import type { ComponentType } from 'react'

interface MainCategoryCardProps {
    title: string
    summary: string
    icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
}

export const MainCategoryCard = ({
    title,
    summary,
    icon: Icon,
}: MainCategoryCardProps) => {
    return (
        <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-(--docs-interactive-text)">
                    <Icon aria-hidden className="size-5" />
                </div>
                <div className="min-w-0 text-lg font-semibold tracking-tight text-on-surface">
                    {title}
                </div>
            </div>
            <div className="text-sm leading-6 text-on-surface-variant">
                {summary}
            </div>
        </div>
    )
}
