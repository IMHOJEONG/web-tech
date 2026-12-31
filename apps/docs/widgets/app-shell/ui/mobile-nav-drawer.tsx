'use client'

import {
    SheetClose,
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
    SheetTrigger,
} from '@web-tech/ui/components/sheet'
import { cn } from '@web-tech/ui/lib/utils'
import {
    BookOpenText,
    Braces,
    Globe,
    Layers,
    Newspaper,
    Smartphone,
    Users,
    X,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Link, usePathname } from '~/shared/i18n/navigation'
import { useEffect, useState } from 'react'
import { useIsHydrated } from '~/shared/lib/use-is-hydrated'
import { Brand } from '~/shared/ui/brand'
import { OfflineLibraryLink } from '~/feature/offline/ui/offline-library-link'
import type { DrawerLinkConfig } from './mobile-nav-drawer.types'
import { APP_NAVIGATION, getActiveNavigationKey } from '../model/app-navigation'

const drawerIcons = {
    feed: Newspaper,
    web: Globe,
    mobile: Smartphone,
    uiux: Braces,
    about: Users,
}
const drawerLinks = APP_NAVIGATION.map((item) => ({
    ...item,
    icon: drawerIcons[item.key],
})) satisfies readonly DrawerLinkConfig[]

// Match the sm:hidden shell boundary, not the shared Sidebar's md breakpoint.
const DESKTOP_SHELL_QUERY = '(min-width: 40rem)'

function DrawerLink({
    href,
    label,
    icon: Icon,
    current,
    onNavigate,
}: {
    href: string
    label: string
    icon: typeof Newspaper
    current?: 'page' | 'location'
    onNavigate: () => void
}) {
    return (
        <Link
            href={href}
            onClick={onNavigate}
            aria-current={current}
            className={cn(
                'ds-focus-ring flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-3 font-display text-base transition-colors',
                current
                    ? 'bg-primary/10 font-bold text-(--docs-interactive-text)'
                    : 'font-medium text-on-surface hover:bg-surface-container'
            )}
        >
            <Icon
                aria-hidden="true"
                className="size-5 shrink-0 @max-[16rem]/menu:hidden"
                strokeWidth={1.8}
            />
            <span className="wrap-anywhere">{label}</span>
            {current && (
                <span
                    aria-hidden="true"
                    className="ml-auto size-1.5 shrink-0 rounded-full bg-current"
                />
            )}
        </Link>
    )
}

export default function MobileNavDrawer() {
    const pathname = usePathname()

    return <MobileNavDrawerContent key={pathname} pathname={pathname} />
}

function MobileNavDrawerContent({ pathname }: { pathname: string }) {
    const inCategory =
        pathname === '/category' || pathname.startsWith('/category/')
    const activeKey =
        pathname === '/' || pathname === '/docs' || inCategory
            ? null
            : getActiveNavigationKey(pathname)
    const [open, setOpen] = useState(false)
    const isHydrated = useIsHydrated()
    useEffect(() => {
        const desktopShell = window.matchMedia(DESKTOP_SHELL_QUERY)
        const closeOnDesktop = (event: MediaQueryListEvent) => {
            if (event.matches) setOpen(false)
        }

        desktopShell.addEventListener('change', closeOnDesktop)
        return () => desktopShell.removeEventListener('change', closeOnDesktop)
    }, [])

    const headerT = useTranslations('header')
    const navT = useTranslations('navigation')
    const categoryT = useTranslations('category.index')
    const closeMenu = () => setOpen(false)

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <div className="contents sm:hidden">
                <SheetTrigger
                    aria-label={headerT('drawer.openAriaLabel')}
                    data-testid="mobile-nav-drawer-trigger"
                    disabled={!isHydrated}
                    className="ds-focus-ring col-start-1 flex min-h-11 w-[2.125rem] shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-primary @max-[20rem]/shell:row-start-2"
                >
                    <svg
                        aria-hidden="true"
                        width="18"
                        height="12"
                        viewBox="0 0 18 12"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-3 w-[1.125rem]"
                    >
                        <path
                            d="M1 1H17M1 6H17M1 11H17"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                        />
                    </svg>
                </SheetTrigger>
                <Link
                    className="ds-focus-ring font-display col-start-2 inline-flex min-h-11 min-w-0 items-center justify-start whitespace-nowrap rounded-md text-lg font-bold tracking-tight text-primary @max-[20rem]/shell:col-span-3 @max-[20rem]/shell:col-start-1 @max-[20rem]/shell:row-start-1"
                    href="/"
                >
                    <Brand />
                </Link>
            </div>

            <SheetContent
                side="left"
                showCloseButton={false}
                className="@container/menu z-[70] flex w-80 max-w-[85vw] flex-col gap-0 border-r border-header-border bg-background p-0 text-on-surface shadow-deep sm:hidden"
            >
                <SheetTitle className="sr-only">
                    {headerT('drawer.title')}
                </SheetTitle>
                <SheetDescription className="sr-only">
                    {headerT('drawer.description')}
                </SheetDescription>

                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-header-border py-2 pl-6 pr-3 @max-[16rem]/menu:px-2">
                    <Link
                        className="ds-focus-ring inline-flex min-h-11 min-w-0 items-center rounded-md font-display wrap-anywhere text-lg font-bold tracking-tight text-(--docs-interactive-text)"
                        aria-current={pathname === '/' ? 'page' : undefined}
                        href="/"
                        onClick={closeMenu}
                    >
                        <Brand />
                    </Link>

                    <SheetClose
                        type="button"
                        aria-label={headerT('drawer.closeAriaLabel')}
                        className="ds-focus-ring inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-on-surface hover:bg-surface-container"
                    >
                        <X
                            aria-hidden="true"
                            className="size-5"
                            strokeWidth={1.8}
                        />
                    </SheetClose>
                </div>

                <nav
                    aria-label={navT('primaryAriaLabel')}
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 @max-[16rem]/menu:px-1"
                >
                    <DrawerLink
                        href="/docs"
                        label={navT('docs')}
                        icon={BookOpenText}
                        current={pathname === '/docs' ? 'page' : undefined}
                        onNavigate={closeMenu}
                    />
                    <DrawerLink
                        href="/category"
                        label={categoryT('label')}
                        icon={Layers}
                        current={
                            inCategory
                                ? pathname === '/category'
                                    ? 'page'
                                    : 'location'
                                : undefined
                        }
                        onNavigate={closeMenu}
                    />
                    <OfflineLibraryLink placement="drawer" />
                    <div className="mx-3 my-3 border-t border-header-border" />
                    {drawerLinks.map((item) => (
                        <DrawerLink
                            key={item.href}
                            href={item.href}
                            label={navT(item.key)}
                            icon={item.icon}
                            current={
                                activeKey === item.key ? 'page' : undefined
                            }
                            onNavigate={closeMenu}
                        />
                    ))}
                </nav>
            </SheetContent>
        </Sheet>
    )
}
