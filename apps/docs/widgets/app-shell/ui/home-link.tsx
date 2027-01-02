'use client'

import { cn } from '@web-tech/ui/lib/utils'
import { Link, usePathname } from '~/shared/i18n/navigation'
import { Brand } from '~/shared/ui/brand'
import { getActiveNavigationKey } from '../model/app-navigation'

export function HomeLink({
    className,
    onClick,
}: {
    className: string
    onClick?: () => void
}) {
    const current = getActiveNavigationKey(usePathname()) === 'home'

    return (
        <Link
            href="/"
            aria-current={current ? 'page' : undefined}
            onClick={onClick}
            className={cn(
                'ds-focus-ring relative inline-flex min-h-11 items-center rounded-md font-display text-lg font-bold tracking-tight',
                current &&
                    'after:absolute after:inset-x-0 after:bottom-1 after:h-0.5 after:rounded-full after:bg-(--docs-interactive-text)',
                className
            )}
        >
            <Brand />
        </Link>
    )
}
