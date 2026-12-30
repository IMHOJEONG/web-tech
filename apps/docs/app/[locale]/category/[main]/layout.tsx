import { SidebarProvider } from '@web-tech/ui/components/sidebar'
import {
    CategoryIndexLink,
    CategorySidebar,
} from '~/widgets/category-sidebar/ui/category-sidebar'

export default function Layout({ children }: { children: React.ReactNode }) {
    return (
        <SidebarProvider>
            <CategorySidebar
                variant="inset"
                className="top-[4.0625rem] h-[calc(100svh-4.0625rem)]"
            />
            <div className="min-w-0 flex-1">
                <div className="docs-shell px-4 pt-4 sm:px-6 md:hidden">
                    <CategoryIndexLink />
                </div>
                {children}
            </div>
        </SidebarProvider>
    )
}
