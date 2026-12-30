import { Metadata } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages, getTranslations } from 'next-intl/server'

import Script from 'next/script'
import '../css/global.css'
import { notFound } from 'next/navigation'
import { isLocale, locales } from '~/shared/i18n/locale-path'

import { Analytics } from '@vercel/analytics/next'
import { PerformanceInsights } from '~/widgets/app-shell/ui/performance-insights'
import { cn } from '@web-tech/ui/lib/utils'
import { getMetadataBase } from '~/lib/seo'
import { getContentDeliveryMode } from '~/lib/content-delivery-mode'
import { mono, notoSansKr, spaceGrotesk } from '~/shared/config/fonts'
import { clientMessages } from '~/shared/message/client-messages'
import {
    REACT_GRAB_SCRIPT_SRC,
    REACT_SCAN_SCRIPT_SRC,
    shouldLoadReactInspectionTools,
} from '~/shared/config/react-inspection-tools'
import { AppTopLoader } from '~/widgets/app-shell/ui/app-top-loader'
import Footer from '~/widgets/app-shell/ui/footer'
import Header from '~/widgets/app-shell/ui/header'
import MobileBottomNav from '~/widgets/app-shell/ui/mobile-bottom-nav'
import { SkipLink } from '~/widgets/app-shell/ui/skip-link'

const shouldLoadInspectionTools = shouldLoadReactInspectionTools()

export function generateStaticParams() {
    return locales.map((locale) => ({ locale }))
}

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('metadata.site')

    return {
        metadataBase: getMetadataBase(),
        title: t('title'),
        description: t('description'),
        openGraph: {
            title: t('ogTitle'),
            description: t('ogDescription'),
            images: ['/og-image.png'],
        },
        twitter: {
            card: 'summary_large_image',
            title: t('ogTitle'),
            description: t('ogDescription'),
            images: ['/og-image.png'],
        },
    }
}

export default async function Layout({
    children,
    params,
}: {
    children: React.ReactNode
    params: Promise<{ locale: string }>
}) {
    if (!isLocale((await params).locale)) notFound()
    const locale = await getLocale()
    const messages = clientMessages(await getMessages())
    const t = await getTranslations('common')

    return (
        <html lang={locale} className="size-full">
            <head>
                {shouldLoadInspectionTools && (
                    <Script
                        src={REACT_SCAN_SCRIPT_SRC}
                        crossOrigin="anonymous"
                        strategy="beforeInteractive"
                    />
                )}
                {shouldLoadInspectionTools && (
                    <Script
                        src={REACT_GRAB_SCRIPT_SRC}
                        crossOrigin="anonymous"
                        strategy="beforeInteractive"
                    />
                )}
                <link rel="icon" href="/favicon.png" type="image/png" />
            </head>
            <NextIntlClientProvider locale={locale} messages={messages}>
                <body
                    className={cn(
                        'flex w-full min-h-screen flex-col',
                        mono.variable,
                        notoSansKr.variable,
                        spaceGrotesk.variable
                    )}
                >
                    <SkipLink label={t('skipToContent')} />
                    <Header />
                    {getContentDeliveryMode() === 'synthetic-preview' && (
                        <p
                            data-testid="synthetic-preview-banner"
                            className="border-b border-outline-variant bg-surface-container-low px-4 py-2 text-center text-sm text-on-surface-variant"
                        >
                            {locale === 'ko'
                                ? '테스트 콘텐츠 · 실제 발행된 글이 아닙니다.'
                                : 'Test content · Not published articles.'}
                        </p>
                    )}
                    <AppTopLoader />
                    <div className="flex-1 pb-16.25 sm:pb-0">{children}</div>
                    <Footer />
                    <MobileBottomNav />
                    <Analytics />
                    <PerformanceInsights />
                </body>
            </NextIntlClientProvider>
            <Script id="tailwindcss-dark-mode">
                {`
                    const isDark =
                        localStorage.theme === "dark" ||
                        (!("theme" in localStorage) && window.matchMedia("(prefers-color-scheme: dark)").matches);

                    document.documentElement.classList.toggle("dark", isDark);
                `}
            </Script>
        </html>
    )
}
