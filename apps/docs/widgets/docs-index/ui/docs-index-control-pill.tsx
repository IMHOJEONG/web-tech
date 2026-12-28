import { cn } from '@web-tech/ui/lib/utils'
import Form from 'next/form'
import { useLocale } from 'next-intl'
import { Link } from '~/shared/i18n/navigation'
import type { ReactNode } from 'react'

type DocsIndexControlPillProps = {
    active: boolean
    params: URLSearchParams
    disabled?: boolean
    children: ReactNode
}

export function DocsIndexControlPill({
    active,
    params,
    disabled = false,
    children,
}: DocsIndexControlPillProps) {
    const locale = useLocale()
    const pillAttributes = {
        'aria-current': active ? ('true' as const) : undefined,
        'data-touch-target': 'docs-index',
        className: cn(
            'ds-focus-ring inline-flex min-h-11 max-w-full items-center rounded-full border px-3.5 py-2 text-xs font-semibold transition',
            active
                ? 'border-primary bg-primary text-primary-foreground shadow-glow-primary'
                : 'border-border bg-surface-container-lowest text-on-surface-variant hover:border-primary/50 hover:text-primary',
            disabled && 'cursor-not-allowed opacity-60'
        ),
    }
    const label = <span className="block max-w-full truncate">{children}</span>
    // Submit high-cardinality combinations only on demand, including before hydration.
    if (disabled)
        return (
            <button type="button" {...pillAttributes} disabled>
                {label}
            </button>
        )
    if (params.size > 1 && (params.has('tag') || params.has('collection'))) {
        return (
            <Form
                action={`/${locale}/docs`}
                prefetch={false}
                className="min-w-0 max-w-full"
            >
                {Array.from(params, ([name, value]) => (
                    <input key={name} type="hidden" name={name} value={value} />
                ))}
                <button type="submit" {...pillAttributes}>
                    {label}
                </button>
            </Form>
        )
    }
    const href = params.size ? `/docs?${params}` : '/docs'
    return (
        <Link href={href} {...pillAttributes}>
            {label}
        </Link>
    )
}
