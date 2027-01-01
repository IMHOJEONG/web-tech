import type { ComponentType } from 'react'

interface SubCategoryCardProps {
    title: string
    summary: string
    countLabel: string
    icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
}

export const SubCategoryCard = ({
    title,
    summary,
    countLabel,
    icon: Icon,
}: SubCategoryCardProps) => {
    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
                <h2 className="flex min-w-0 flex-wrap items-center gap-2 text-lg font-semibold tracking-tight text-on-surface">
                    <Icon
                        aria-hidden
                        className="size-5 shrink-0 text-(--docs-interactive-text)"
                    />
                    <span className="min-w-0">{title}</span>
                </h2>
                <span className="ml-auto text-xs font-medium text-on-surface-variant">
                    {countLabel}
                </span>
            </div>
            <p className="text-sm leading-6 text-on-surface-variant">
                {summary}
            </p>
        </div>
    )
}
