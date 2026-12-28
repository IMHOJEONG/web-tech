import { NextResponse, NextRequest } from 'next/server'
import { REQUEST_ID_HEADER } from './lib/runtime-observation'
import { getRequestBlockReason } from './lib/request-blocklist'
import createMiddleware from 'next-intl/middleware'
import { routing } from './shared/i18n/routing'
import { stripLocale } from './shared/i18n/locale-path'

const handleLocale = createMiddleware(routing)
// Docs provide their own alternates in HTML, after resolving filters and pagination.
const handleDocsLocale = createMiddleware({ ...routing, alternateLinks: false })

export function proxy(request: NextRequest) {
    const blockReason = getRequestBlockReason(
        stripLocale(request.nextUrl.pathname),
        request.method
    )

    if (!blockReason) {
        const pathname = request.nextUrl.pathname
        const requestHeaders = new Headers(request.headers)
        const requestId = crypto.randomUUID()
        requestHeaders.set(REQUEST_ID_HEADER, requestId)
        if (
            /^\/(api|_next|_vercel)(\/|$)/.test(pathname) ||
            /\.[^/]+$/.test(pathname)
        ) {
            const response = NextResponse.next({
                request: { headers: requestHeaders },
            })
            if (pathname === '/api/search')
                response.headers.set(REQUEST_ID_HEADER, requestId)
            return response
        }
        // Never accept an external correlation ID as our server-issued ID.
        const path = stripLocale(pathname)
        const isDocs = /^\/docs(?:\/|$)/.test(path)
        const handler =
            isDocs || /^\/read\/docs(?:\/|$)/.test(path)
                ? handleDocsLocale
                : handleLocale
        const response = handler(
            new NextRequest(request, { headers: requestHeaders })
        )
        if (isDocs) {
            response.headers.set(REQUEST_ID_HEADER, requestId)
        }
        return response
    }

    console.warn('[docs] Blocked suspicious request.', {
        method: request.method,
        pathname: request.nextUrl.pathname,
        reason: blockReason,
    })

    return new NextResponse(null, {
        status: 404,
        headers: {
            'cache-control': 'no-store',
        },
    })
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|webp|gif|svg|ico|css|js|txt|xml|woff2?)$).*)',
    ],
}
