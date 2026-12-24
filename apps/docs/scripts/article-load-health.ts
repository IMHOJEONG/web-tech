import type { Page, Request } from '@playwright/test'

type NetworkSnapshot = {
    koreanFontRequests: number
    koreanFontResponses: number[]
    koreanFontFinished: number
    httpWarnings: string[]
    failures: { resource: string; reason: string }[]
}

function resourceKind(request: Request, page: Page) {
    if (
        request.resourceType() === 'stylesheet' &&
        !request.serviceWorker() &&
        request.frame() === page.mainFrame()
    )
        return 'stylesheet'
    const path = new URL(request.url()).pathname
    if (
        request.resourceType() === 'font' &&
        /\/NotoSansKRVariable[^/]*\.woff2$/i.test(path)
    )
        return 'korean-font'
    if (request.resourceType() === 'script' && path.startsWith('/_next/'))
        return 'app-script'
    return null
}

// Record response and transport separately: HTTP errors can also trigger requestfailed.
export function observeArticleLoad(page: Page) {
    let koreanFontRequests = 0
    let koreanFontFinished = 0
    page.on('request', (request) => {
        if (resourceKind(request, page) === 'korean-font') koreanFontRequests++
    })
    page.on('requestfinished', (request) => {
        if (resourceKind(request, page) === 'korean-font') koreanFontFinished++
    })
    const koreanFontResponses: number[] = []
    const failures: NetworkSnapshot['failures'] = []
    const httpWarnings: string[] = []
    page.on('response', (response) => {
        const request = response.request()
        const resource = resourceKind(request, page)
        const status = response.status()
        if (!resource) {
            // The navigation response is assessed separately via row.status.
            if (
                status >= 400 &&
                !(
                    request.isNavigationRequest() &&
                    request.frame() === page.mainFrame()
                )
            )
                httpWarnings.push(request.resourceType() + ':http-' + status)
            return
        }
        if (resource === 'korean-font') koreanFontResponses.push(status)
        if (status >= 400) failures.push({ resource, reason: 'http-' + status })
    })
    page.on('requestfailed', (request) => {
        const resource = resourceKind(request, page)
        if (!resource) return
        const reason = request
            .failure()
            ?.errorText.match(/^net::ERR_[A-Z0-9_]+/)?.[0]
        failures.push({ resource, reason: reason ?? 'transport' })
    })

    // Keep network evidence available even if the DOM is no longer accessible.
    const readNetwork = (): NetworkSnapshot => ({
        koreanFontRequests,
        koreanFontResponses: [...koreanFontResponses],
        koreanFontFinished,
        httpWarnings: [...httpWarnings],
        failures: [...failures],
    })
    const readHealth = async () => {
        const state = await page.evaluate(() => {
            const article = document.querySelector('main article.mdx-wrapper')
            const hasBodyText = (root: Element) => {
                // Keep collapsed HTML content, but do not count SVG metadata as prose.
                const walker = document.createTreeWalker(
                    root,
                    NodeFilter.SHOW_TEXT
                )
                while (walker.nextNode()) {
                    const node = walker.currentNode
                    if (
                        node.textContent?.trim() &&
                        !(node.parentElement instanceof SVGElement)
                    )
                        return true
                }
                return false
            }
            const visible = (element: Element) =>
                element.checkVisibility({
                    opacityProperty: true,
                    visibilityProperty: true,
                })
            const hasArea = (element: Element) => {
                const { width, height } = element.getBoundingClientRect()
                return width > 0 && height > 0 && visible(element)
            }
            const isReadyImage = (image: HTMLImageElement) =>
                image.complete && image.naturalWidth > 0 && hasArea(image)
            const painted = (color: string, opacity: string) =>
                Number(opacity) > 0 &&
                color !== 'none' &&
                !(color.startsWith('rgba(') && color.endsWith(', 0)')) &&
                !color.endsWith(' / 0)')
            // An open diagonal has a bounding box but may enclose no area.
            // Rasterize just the local fill, never the page or an external image.
            const hasFillArea = (
                shape: Element,
                style: CSSStyleDeclaration
            ) => {
                if (shape instanceof SVGLineElement) return false
                let path: Path2D
                if (shape instanceof SVGPathElement) {
                    const data = style.d.match(/^path\("([^"]+)"\)$/)?.[1]
                    if (!data) return false
                    path = new Path2D(data)
                } else if (
                    shape instanceof SVGPolygonElement ||
                    shape instanceof SVGPolylineElement
                ) {
                    const points = shape.animatedPoints
                    if (points.length < 3) return false
                    path = new Path2D()
                    for (const point of points) path.lineTo(point.x, point.y)
                } else {
                    return true
                }
                const { x, y, width, height } = shape.getBBox()
                if (!width || !height) return false
                const size = 64
                const ctx = new OffscreenCanvas(size, size).getContext('2d')
                if (!ctx) return false
                ctx.scale(size / width, size / height)
                ctx.translate(-x, -y)
                ctx.fill(
                    path,
                    style.fillRule === 'evenodd' ? 'evenodd' : 'nonzero'
                )
                return ctx
                    .getImageData(0, 0, size, size)
                    .data.some((v) => v > 0)
            }
            const hasGraphic = (svg: SVGSVGElement) => {
                if (!hasArea(svg)) return false
                // The viewport, metadata and unreferenced definitions are not drawings.
                const shapes = svg.querySelectorAll(
                    'path, rect, circle, ellipse, line, polyline, polygon, text, use'
                )
                return Array.from(shapes).some((shape) => {
                    if (
                        !visible(shape) ||
                        shape.closest(
                            'defs, symbol, clipPath, mask, marker, pattern'
                        )
                    )
                        return false
                    // A stroke cannot revive a disabled basic shape, even if rotated.
                    if (
                        shape instanceof SVGRectElement ||
                        shape instanceof SVGEllipseElement ||
                        shape instanceof SVGCircleElement
                    ) {
                        const box = shape.getBBox()
                        if (!box.width || !box.height) return false
                    }
                    const { width, height } = shape.getBoundingClientRect()
                    if (!width && !height) return false
                    const style = getComputedStyle(shape)
                    // A horizontal or vertical stroke has only one nonzero dimension.
                    if (
                        parseFloat(style.strokeWidth) > 0 &&
                        painted(style.stroke, style.strokeOpacity)
                    )
                        return true
                    return (
                        width > 0 &&
                        height > 0 &&
                        painted(style.fill, style.fillOpacity) &&
                        hasFillArea(shape, style)
                    )
                })
            }
            const bodyReady = Boolean(
                article?.getClientRects().length &&
                !article.querySelector('[data-offline-loading]') &&
                (hasBodyText(article) ||
                    Array.from(article.querySelectorAll('img')).some(
                        isReadyImage
                    ) ||
                    Array.from(article.querySelectorAll('svg')).some(
                        hasGraphic
                    ))
            )
            const korean = document.documentElement.lang.split('-')[0] === 'ko'
            const font = Array.from(document.fonts).find((face) =>
                /^["']?notoSansKr["']?$/i.test(face.family)
            )
            const grid = article?.closest('.article-content-grid')
            // Remote bodies can retain the same classes and data attributes as the layout.
            const tocSlots = Array.from(
                grid?.querySelectorAll(
                    ':scope > aside, :scope > main > [data-testid="article-mobile-toc"]'
                ) ?? []
            )
            const panel = tocSlots
                .map((slot) => slot.querySelector('details'))
                .find((el) => el?.getClientRects().length)
            const links = panel?.querySelectorAll('nav a[data-toc-depth]')
            const current = panel?.querySelectorAll(
                'nav a[aria-current="location"]'
            )
            // Older deployments have the conditional TOC wrappers but no count.
            const count = grid?.getAttribute('data-toc-count')
            const expected = count == null ? null : Number(count)
            let hasTargets = expected !== 0
            if (expected === null) {
                // Legacy layouts reserve a column only for a filtered TOC.
                // Native JSX and Markdown headings can have identical DOM.
                const main = grid?.querySelector(':scope > main')
                hasTargets =
                    tocSlots.length > 0 ||
                    (!!main &&
                        main.classList.contains('min-w-0') &&
                        !main.classList.contains('lg:col-span-2'))
            }
            const toc = !panel
                ? hasTargets
                    ? 'missing'
                    : 'absent'
                : !links?.length ||
                    current?.length !== 1 ||
                    (expected !== null && links.length !== expected)
                  ? 'inactive'
                  : 'active'
            return { bodyReady, korean, font: font?.status ?? 'missing', toc }
        })
        const issues: string[] = []
        if (!state.bodyReady) issues.push('body-not-ready')
        if (state.korean && state.font !== 'loaded')
            issues.push('korean-font-' + state.font)
        if (state.toc === 'missing') issues.push('toc-missing')
        if (state.toc === 'inactive') issues.push('toc-inactive')
        if (failures.length) issues.push('resource-failure')
        return {
            ...state,
            ...readNetwork(),
            issues,
        }
    }
    return { readHealth, readNetwork }
}

export function assessMeasurement(
    row: {
        status?: number
        error?: string
        errors: string[]
        cls?: number | null
        health?: { issues: string[] }
    },
    network: NetworkSnapshot
) {
    // A request can fail during the last page.evaluate after the DOM snapshot.
    const healthIssues = new Set(row.health?.issues ?? ['missing-observation'])
    if (network.failures.length) healthIssues.add('resource-failure')
    const health = { ...row.health, ...network, issues: [...healthIssues] }
    const issues = [...health.issues]
    if (row.status !== 200) issues.push('document-response')
    if (row.error || row.errors.length) issues.push('page-or-request-error')
    if (typeof row.cls !== 'number' || !Number.isFinite(row.cls) || row.cls < 0)
        issues.push('missing-cls')
    // A valid page may genuinely have no shifts. Never turn a failed visit into a zero.
    return {
        health,
        valid: !issues.length,
        issues,
        cls: issues.length ? null : row.cls,
    }
}
