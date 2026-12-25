import type { JSHandle, Page, Request } from '@playwright/test'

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

// Runs in the measurement browser. Keep the original timeline and inline styles.
function prepareDiagram(node: Node) {
    if (
        !(node instanceof SVGSVGElement) ||
        node.ownerSVGElement ||
        !node.isConnected
    )
        return null
    const svg = node
    const running = svg
        .getAnimations({ subtree: true })
        .filter((a) => a.playState === 'running')
    const resumeSmil = !svg.animationsPaused()
    const masks: Animation[] = []
    function restore() {
        for (const mask of masks.splice(0)) mask.cancel()
    }
    function release() {
        try {
            restore()
        } finally {
            if (resumeSmil) svg.unpauseAnimations()
            for (const animation of running) {
                if (animation.playState === 'paused') animation.play()
            }
        }
    }
    try {
        if (resumeSmil) svg.pauseAnimations()
        for (const animation of running) animation.pause()
    } catch (error) {
        release()
        throw error
    }
    return {
        async clip() {
            // Pause takes effect on the animation timeline's next frame.
            await new Promise(requestAnimationFrame)
            if (
                !svg.isConnected ||
                !svg.checkVisibility({
                    opacityProperty: true,
                    visibilityProperty: true,
                })
            )
                return null
            const box = svg.getBoundingClientRect()
            if (!box.width || !box.height) return null
            const x = Math.max(0, Math.floor(box.left + scrollX))
            const y = Math.max(0, Math.floor(box.top + scrollY))
            const width = Math.ceil(box.right + scrollX) - x
            const height = Math.ceil(box.bottom + scrollY) - y
            if (width <= 0 || height <= 0) return null
            const scale = Math.min(
                1,
                2048 / (Math.max(width, height) * devicePixelRatio)
            )
            return { x, y, width, height, scale }
        },
        hide() {
            // Never touch style attributes or the authored opacity transition.
            // A transparent mask still suppresses paint when both filter and
            // clip-path are pinned by the author's important declarations.
            const frame = {
                filter: 'opacity(0)',
                clipPath: 'inset(100%)',
                maskImage: 'linear-gradient(transparent, transparent)',
            }
            for (const child of svg.children) {
                if (!(child instanceof SVGGraphicsElement)) continue
                const mask = child.animate([frame, frame], {
                    duration: 1,
                    fill: 'both',
                })
                masks.push(mask)
                mask.pause()
                mask.currentTime = 0
            }
        },
        reveal: restore,
        inArticle() {
            const article = document.querySelector('main article.mdx-wrapper')
            return (
                !!article?.contains(svg) &&
                !article.querySelector('[data-offline-loading]')
            )
        },
        release,
    }
}

// Runs as one browser task: streaming cannot replace the body between these reads.
function captureArticle(measure: boolean) {
    const article = document.querySelector('main article.mdx-wrapper')
    const readMetrics = () => {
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
            lcp: metrics.lcp && { ...metrics.lcp },
            cls: PerformanceObserver.supportedEntryTypes.includes(
                'layout-shift'
            )
                ? metrics.cls
                : null,
            observedUntilMs,
            title: document.title,
            articleText: article?.textContent || '',
            imageCount: document.images.length,
            brokenImages: [...document.images]
                .filter((i) => i.complete && !i.naturalWidth)
                .map((i) => i.currentSrc),
        }
    }
    const snapshot = measure ? readMetrics() : null
    const hasBodyText = (root: Element) => {
        // Check ancestry, not visibility: closed disclosures still contain prose.
        // Inline SVG must go through the paint probe, including foreignObject.
        const nonContent = [
            'style',
            'script',
            'noscript',
            'template',
            'title',
            'svg',
            'iframe',
            'canvas',
            'audio',
            'video',
            'datalist',
        ].join(',')
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
        while (walker.nextNode()) {
            const node = walker.currentNode
            if (
                node.textContent?.trim() &&
                !node.parentElement?.closest(nonContent)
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
    const available =
        article?.getClientRects().length &&
        !article.querySelector('[data-offline-loading]')
    const bodyReady = Boolean(
        available &&
        article &&
        (hasBodyText(article) ||
            Array.from(article.querySelectorAll('img')).some(isReadyImage))
    )
    const needsPaint = Boolean(
        available && !bodyReady && article?.querySelector('svg')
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
    const current = panel?.querySelectorAll('nav a[aria-current="location"]')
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
    const state = {
        bodyReady,
        needsPaint,
        korean,
        font: font?.status ?? 'missing',
        toc,
    }
    // Keep SVG identity and markup inside Chromium, not in the measurement output.
    const diagrams = new Map<Element, string>()
    if (measure && needsPaint && article) {
        for (const svg of article.querySelectorAll('svg')) {
            if (!svg.ownerSVGElement) diagrams.set(svg, svg.outerHTML)
        }
    }
    return { state, snapshot, diagrams }
}

type Cutoff = JSHandle<ReturnType<typeof captureArticle>>

// Only the measurement browser sees these cropped frames. Do not save or return them.
export async function hasPaintedSvg(page: Page, cutoff?: Cutoff) {
    const scroll = await page.evaluate(() => ({ left: scrollX, top: scrollY }))
    const session = await page.context().newCDPSession(page)
    try {
        const diagrams = await page
            .locator('main article.mdx-wrapper')
            .first()
            .locator('svg')
            .elementHandles()
        try {
            for (const svg of diagrams) {
                const matchesCutoff = () =>
                    !cutoff ||
                    svg.evaluate(
                        (element, sample) =>
                            element instanceof SVGSVGElement &&
                            sample.diagrams.get(element) === element.outerHTML,
                        cutoff
                    )
                if (!(await matchesCutoff())) continue
                const probe = await svg.evaluateHandle(prepareDiagram)
                try {
                    // A one-off change in the crop is not evidence of SVG paint.
                    for (let attempt = 0; attempt < 2; attempt++) {
                        const clip = await probe.evaluate((p) => p?.clip())
                        if (!clip) break
                        const capture = async () =>
                            (
                                await session.send('Page.captureScreenshot', {
                                    format: 'png',
                                    captureBeyondViewport: true,
                                    clip,
                                })
                            ).data
                        const before = await capture()
                        let hidden: string
                        try {
                            await probe.evaluate((p) => p?.hide())
                            hidden = await capture()
                        } finally {
                            await probe.evaluate((p) => p?.reveal())
                        }
                        if (before !== (await capture())) continue
                        if (
                            before !== hidden &&
                            (await matchesCutoff()) &&
                            (await probe.evaluate((p) => p?.inArticle()))
                        )
                            return true
                        break
                    }
                } finally {
                    try {
                        await probe.evaluate((p) => p?.release())
                    } finally {
                        await probe.dispose()
                    }
                }
            }
            return false
        } finally {
            await Promise.all(diagrams.map((svg) => svg.dispose()))
        }
    } finally {
        try {
            // captureBeyondViewport can clamp scroll offsets on a viewport-relative page.
            await page.evaluate(({ left, top }) => {
                if (scrollX !== left || scrollY !== top)
                    window.scrollTo({ left, top, behavior: 'instant' })
            }, scroll)
        } finally {
            await session.detach()
        }
    }
}

// Record response and transport separately: HTTP errors can also trigger requestfailed.
export function observeArticleLoad(page: Page, probeSvg = hasPaintedSvg) {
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
    const assess = async (
        { needsPaint, ...state }: ReturnType<typeof captureArticle>['state'],
        cutoff?: Cutoff
    ) => {
        if (needsPaint) state.bodyReady = await probeSvg(page, cutoff)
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
    const readHealth = async () => {
        const { state } = await page.evaluate(captureArticle, false)
        return assess(state)
    }
    const finishMeasurement = async () => {
        const cutoff = await page.evaluateHandle(captureArticle, true)
        try {
            const { state, snapshot } = await cutoff.evaluate(
                ({ state, snapshot }) => ({ state, snapshot })
            )
            if (!snapshot) throw new Error('Missing performance snapshot')
            return { ...snapshot, health: await assess(state, cutoff) }
        } finally {
            await cutoff.dispose()
        }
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
