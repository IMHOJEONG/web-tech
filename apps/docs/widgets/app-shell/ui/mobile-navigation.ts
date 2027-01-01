import { Braces, Globe, Newspaper, Smartphone, Users } from 'lucide-react'
import { APP_NAVIGATION } from '../model/app-navigation'
import type { DrawerLinkConfig } from './mobile-nav-drawer.types'

const icons = {
    feed: Newspaper,
    web: Globe,
    mobile: Smartphone,
    uiux: Braces,
    about: Users,
}

export const MOBILE_NAVIGATION = APP_NAVIGATION.map((item) => ({
    ...item,
    icon: icons[item.key],
})) satisfies readonly DrawerLinkConfig[]
