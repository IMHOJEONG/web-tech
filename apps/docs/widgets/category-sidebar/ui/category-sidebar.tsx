'use client'

import {
    Sidebar,
    SidebarContent,
    SidebarGroup,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
} from '@web-tech/ui/components/sidebar'
import { cn } from '@web-tech/ui/lib/utils'
import { ArrowLeft } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { Suspense, type ComponentProps } from 'react'
import { Link, usePathname } from '~/shared/i18n/navigation'
import {
    categoryTree,
    makeCategoryUrl,
} from '~/entities/category/model/category'

const linkStyle = cn(
    'h-9 gap-2.5 text-on-surface hover:bg-surface-container-high hover:text-on-surface',
    'data-[active=true]:bg-primary/10 data-[active=true]:text-(--docs-interactive-text)',
    'focus-visible:ring-inset focus-visible:ring-(--docs-interactive-text) [&>svg]:size-4'
)

export function CategoryIndexLink() {
    const t = useTranslations('category.index')
    return (
        <Link
            href="/category"
            className="inline-flex min-h-10 items-center gap-2 rounded-md text-sm font-medium text-on-surface-variant hover:text-(--docs-interactive-text) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--docs-interactive-text)"
        >
            <ArrowLeft className="size-4" aria-hidden />
            {t('label')}
        </Link>
    )
}

export function CategorySidebar(props: ComponentProps<typeof Sidebar>) {
    const t = useTranslations('category.index')
    return (
        <Sidebar collapsible="offcanvas" {...props}>
            <SidebarContent>
                <SidebarGroup>
                    <nav aria-label={t('groupsLabel')}>
                        <div className="mb-2 border-b border-outline-variant px-2 pb-2">
                            <CategoryIndexLink />
                        </div>
                        <Suspense fallback={<CategoryMenu />}>
                            <ActiveMenu />
                        </Suspense>
                    </nav>
                </SidebarGroup>
            </SidebarContent>
        </Sidebar>
    )
}

function ActiveMenu() {
    const pathname = usePathname()?.replace(/\/$/, '')
    return <CategoryMenu pathname={pathname} />
}

function CategoryMenu({ pathname }: { pathname?: string }) {
    return (
        <SidebarMenu className="gap-3">
            {categoryTree.map((group) => {
                const href = makeCategoryUrl([group.url])
                const current = pathname === href
                return (
                    <SidebarMenuItem key={href} className="flex flex-col gap-1">
                        <SidebarMenuButton
                            isActive={current}
                            className={cn(linkStyle, 'font-semibold')}
                            render={
                                <Link
                                    href={href}
                                    aria-current={current ? 'page' : undefined}
                                />
                            }
                        >
                            <group.icon aria-hidden />
                            <span>{group.title}</span>
                        </SidebarMenuButton>
                        <SidebarMenuSub className="mr-0 ml-4 translate-x-0 gap-0.5 border-outline-variant py-0 pr-0 pl-3">
                            {group.sub.map((topic) => {
                                const topicHref = makeCategoryUrl([
                                    group.url,
                                    topic.url,
                                ])
                                const active = pathname === topicHref
                                return (
                                    <SidebarMenuSubItem key={topicHref}>
                                        <SidebarMenuSubButton
                                            isActive={active}
                                            className={cn(
                                                linkStyle,
                                                'translate-x-0 data-[active=true]:font-semibold [&>svg]:text-current'
                                            )}
                                            render={
                                                <Link
                                                    href={topicHref}
                                                    aria-current={
                                                        active
                                                            ? 'page'
                                                            : undefined
                                                    }
                                                />
                                            }
                                        >
                                            <topic.icon aria-hidden />
                                            <span>{topic.title}</span>
                                        </SidebarMenuSubButton>
                                    </SidebarMenuSubItem>
                                )
                            })}
                        </SidebarMenuSub>
                    </SidebarMenuItem>
                )
            })}
        </SidebarMenu>
    )
}
