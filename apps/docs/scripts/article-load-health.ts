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
        const state = await page.evaluate(async () => {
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
            // Render an inert image at the SVG viewport, not the bounds of its paths.
            // Copy the page's CSS without inserting a probe into the measured layout.
            const hasGraphic = async (svg: SVGSVGElement) => {
                if (svg.ownerSVGElement || !hasArea(svg)) return false
                const { clientWidth, clientHeight } = svg
                if (!clientWidth || !clientHeight) return false
                const isolated = document.implementation.createDocument(
                    null,
                    ''
                )
                const copy = isolated.importNode(svg, true)
                const originals = [svg, ...svg.querySelectorAll('*')]
                const clones = [copy, ...copy.querySelectorAll('*')]
                const properties = [
                    'display',
                    'visibility',
                    'opacity',
                    'color',
                    'fill',
                    'fill-opacity',
                    'fill-rule',
                    'stroke',
                    'stroke-opacity',
                    'stroke-width',
                    'stroke-linecap',
                    'stroke-linejoin',
                    'stroke-dasharray',
                    'stroke-dashoffset',
                    'clip-path',
                    'clip-rule',
                    'mask-image',
                    'filter',
                    'stop-color',
                    'stop-opacity',
                    'transform',
                    'transform-origin',
                    'transform-box',
                    'vector-effect',
                    'font-size',
                    'font-family',
                    'font-weight',
                    'text-anchor',
                    'd',
                    'cx',
                    'cy',
                    'r',
                    'rx',
                    'ry',
                    'x',
                    'y',
                    'width',
                    'height',
                ]
                clones.forEach((clone, index) => {
                    const original = originals[index]
                    if (
                        !(original instanceof SVGElement) ||
                        !(clone instanceof SVGElement)
                    )
                        return
                    const style = getComputedStyle(original)
                    clone.removeAttribute('style')
                    for (const property of properties) {
                        const value = style.getPropertyValue(property)
                        if (value) clone.style.setProperty(property, value)
                    }
                })
                copy.querySelectorAll(
                    'script, style, foreignObject, animate, animateMotion, animateTransform, set'
                ).forEach((node) => node.remove())
                // Bound the raster cost for large diagrams while preserving the viewport.
                const scale = Math.min(
                    1,
                    2048 / Math.max(clientWidth, clientHeight)
                )
                const width = Math.max(1, Math.round(clientWidth * scale))
                const height = Math.max(1, Math.round(clientHeight * scale))
                const xml = new XMLSerializer().serializeToString(copy)
                const url = URL.createObjectURL(
                    new Blob([xml], { type: 'image/svg+xml' })
                )
                try {
                    const image = new Image()
                    image.src = url
                    await image.decode()
                    const ctx = new OffscreenCanvas(width, height).getContext(
                        '2d'
                    )
                    if (!ctx) return false
                    ctx.drawImage(image, 0, 0, width, height)
                    const pixels = ctx.getImageData(0, 0, width, height).data
                    for (let i = 3; i < pixels.length; i += 4) {
                        if (pixels[i]) return true
                    }
                    return false
                } catch {
                    // An undecodable image is not evidence that the article is ready.
                    return false
                } finally {
                    URL.revokeObjectURL(url)
                }
            }
            const hasContent = async (root: Element) => {
                if (
                    hasBodyText(root) ||
                    Array.from(root.querySelectorAll('img')).some(isReadyImage)
                )
                    return true
                for (const svg of root.querySelectorAll('svg')) {
                    if (await hasGraphic(svg)) return true
                }
                return false
            }
            const bodyReady = Boolean(
                article?.getClientRects().length &&
                !article.querySelector('[data-offline-loading]') &&
                (await hasContent(article)) &&
                article.isConnected &&
                !article.querySelector('[data-offline-loading]')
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
