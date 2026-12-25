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

// Runs in Chromium via addInitScript. Keep callbacks and the final drain on one reducer.
export function installArticleObservers() {
    let windowStart = 0
    let lastShift = 0
    let windowValue = 0
    let cls = 0
    const candidate = (entry: LargestContentfulPaint) => ({
        ms: entry.startTime,
        size: entry.size,
        tag: entry.element?.tagName,
        url: entry.url,
        text: entry.element?.textContent?.slice(0, 100),
    })
    let lcp: ReturnType<typeof candidate> | null = null
    const consume = (entries: PerformanceEntry[]) => {
        for (const entry of entries) {
            if (entry.entryType === 'largest-contentful-paint') {
                lcp = candidate(entry as LargestContentfulPaint)
                continue
            }
            const shift = entry as PerformanceEntry & {
                hadRecentInput: boolean
                value: number
            }
            if (shift.hadRecentInput) continue
            if (
                shift.startTime - lastShift > 1000 ||
                shift.startTime - windowStart > 5000
            ) {
                windowStart = shift.startTime
                windowValue = 0
            }
            windowValue += shift.value
            lastShift = shift.startTime
            cls = Math.max(cls, windowValue)
        }
    }
    const observer = new PerformanceObserver((list) =>
        consume(list.getEntries())
    )
    observer.observe({ type: 'largest-contentful-paint', buffered: true })
    observer.observe({ type: 'layout-shift', buffered: true })
    const snapshot = () => {
        consume(observer.takeRecords())
        return { cls, lcp }
    }
    Object.assign(window, { __articleMetrics: snapshot })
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
                const references = new Set<SVGElement>()
                const copied = new Set<Element>()
                const localTarget = (href: string) => {
                    if (!href.startsWith('#')) return
                    const target = document.getElementById(href.slice(1))
                    if (target instanceof SVGElement && !target.contains(svg)) {
                        references.add(target)
                    }
                }
                const placement = ['transform', 'translate', 'rotate', 'scale']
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
                    ...placement,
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
                const inherited = new Set([
                    'visibility',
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
                    'clip-rule',
                    'font-size',
                    'font-family',
                    'font-weight',
                    'text-anchor',
                ])
                // Computed values alone cannot distinguish an explicit rule from inheritance.
                const rules: CSSStyleRule[] = []
                const sheets = new Set<CSSStyleSheet>()
                function collectSheet(sheet: CSSStyleSheet) {
                    if (sheets.has(sheet) || sheet.disabled) return
                    sheets.add(sheet)
                    const media = sheet.media.mediaText
                    if (media && !matchMedia(media).matches) return
                    try {
                        collectRules(sheet.cssRules)
                    } catch (error) {
                        // Cross-origin sheets can apply without exposing their rules.
                        if (
                            !(
                                error instanceof DOMException &&
                                error.name === 'SecurityError'
                            )
                        )
                            throw error
                    }
                }
                function collectRules(list: CSSRuleList) {
                    for (const rule of list) {
                        if (rule instanceof CSSImportRule && rule.styleSheet)
                            collectSheet(rule.styleSheet)
                        if (
                            rule instanceof CSSMediaRule &&
                            !matchMedia(rule.conditionText).matches
                        )
                            continue
                        if (
                            rule instanceof CSSSupportsRule &&
                            !CSS.supports(rule.conditionText)
                        )
                            continue
                        if (
                            rule instanceof CSSStyleRule &&
                            Array.from(rule.style).some((key) =>
                                inherited.has(key)
                            )
                        )
                            rules.push(rule)
                        if (rule instanceof CSSGroupingRule)
                            collectRules(rule.cssRules)
                    }
                }
                for (const sheet of [
                    ...document.styleSheets,
                    ...document.adoptedStyleSheets,
                ])
                    collectSheet(sheet)
                const cloneTree = (root: SVGElement) => {
                    const tree = isolated.importNode(root, true)
                    const originals = [root, ...root.querySelectorAll('*')]
                    const clones = [tree, ...tree.querySelectorAll('*')]
                    clones.forEach((clone, index) => {
                        const original = originals[index]
                        if (
                            !(original instanceof SVGElement) ||
                            !(clone instanceof SVGElement)
                        )
                            return
                        copied.add(original)
                        const style = getComputedStyle(original)
                        const matched = rules.filter((rule) =>
                            original.matches(rule.selectorText)
                        )
                        const parent =
                            original.parentElement &&
                            getComputedStyle(original.parentElement)
                        const href =
                            original.getAttribute('href') ??
                            original.getAttribute('xlink:href')
                        if (href) localTarget(href)
                        clone.removeAttribute('style')
                        for (const property of properties) {
                            // The outer transform places the image on the page, not inside itself.
                            if (
                                original === svg &&
                                placement.includes(property)
                            ) {
                                clone.removeAttribute(property)
                                continue
                            }
                            const value = style.getPropertyValue(property)
                            if (!value) continue
                            for (const match of value.matchAll(
                                /url\(["']?(#[^"')]+)["']?\)/g
                            )) {
                                if (match[1]) localTarget(match[1])
                            }
                            // Do not pin a definition's inherited defaults over the use instance.
                            if (
                                original !== svg &&
                                inherited.has(property) &&
                                !original.style.getPropertyValue(property) &&
                                !matched.some((rule) => {
                                    const value =
                                        rule.style.getPropertyValue(property)
                                    return (
                                        value &&
                                        value !== 'inherit' &&
                                        value !== 'unset'
                                    )
                                }) &&
                                parent?.getPropertyValue(property) === value
                            )
                                continue
                            clone.style.setProperty(property, value)
                        }
                    })
                    return tree
                }
                const copy = cloneTree(svg)
                const defs = isolated.createElementNS(
                    'http://www.w3.org/2000/svg',
                    'defs'
                )
                // Iterating the set also visits references discovered in copied definitions.
                for (const target of references) {
                    if (!copied.has(target)) defs.append(cloneTree(target))
                }
                if (defs.childElementCount) copy.prepend(defs)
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
    // Take a value snapshot before SVG decoding can extend the observation window.
    const finishMeasurement = async () => {
        const snapshot = await page.evaluate(() => {
            const { __articleMetrics } = window as Window & {
                __articleMetrics?: () => {
                    cls: number
                    lcp: { ms: number } | null
                }
            }
            if (!__articleMetrics)
                throw new Error('Missing performance observation')
            const observedUntilMs = performance.now()
            const metrics = __articleMetrics()
            const n = performance.getEntriesByType(
                'navigation'
            )[0] as PerformanceNavigationTiming
            const p = performance.getEntriesByType('paint')
            return {
                navigation: n.toJSON(),
                ttfbMs: n.responseStart - n.startTime,
                requestToFirstByteMs: n.responseStart - n.requestStart,
                fcpMs: p.find((x) => x.name === 'first-contentful-paint')
                    ?.startTime,
                lcp: metrics.lcp,
                cls: PerformanceObserver.supportedEntryTypes.includes(
                    'layout-shift'
                )
                    ? metrics.cls
                    : null,
                observedUntilMs,
                title: document.title,
                articleText:
                    document.querySelector('.mdx-wrapper')?.textContent || '',
                imageCount: document.images.length,
                brokenImages: [...document.images]
                    .filter((i) => i.complete && !i.naturalWidth)
                    .map((i) => i.currentSrc),
            }
        })
        const health = await readHealth()
        return { ...snapshot, health }
    }
    return { readHealth, readNetwork, finishMeasurement }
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
