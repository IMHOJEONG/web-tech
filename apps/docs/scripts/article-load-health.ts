import type { Page, Request } from '@playwright/test'

type NetworkSnapshot = {
    koreanFontRequests: number
    koreanFontResponses: number[]
    koreanFontFinished: number
    failures: { resource: string; reason: string }[]
}

function resourceKind(request: Request) {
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
        if (resourceKind(request) === 'korean-font') koreanFontRequests++
    })
    page.on('requestfinished', (request) => {
        if (resourceKind(request) === 'korean-font') koreanFontFinished++
    })
    const koreanFontResponses: number[] = []
    const failures: NetworkSnapshot['failures'] = []
    page.on('response', (response) => {
        const resource = resourceKind(response.request())
        if (!resource) return
        const status = response.status()
        if (resource === 'korean-font') koreanFontResponses.push(status)
        if (status >= 400) failures.push({ resource, reason: 'http-' + status })
    })
    page.on('requestfailed', (request) => {
        const resource = resourceKind(request)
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
        failures: [...failures],
    })
    const readHealth = async () => {
        const state = await page.evaluate(() => {
            const article = document.querySelector('main article.mdx-wrapper')
            const isReadyImage = (image: HTMLImageElement) => {
                // A pending or broken image can still occupy its declared size.
                if (!image.complete || !image.naturalWidth) return false
                const { width, height } = image.getBoundingClientRect()
                return (
                    width > 0 &&
                    height > 0 &&
                    image.checkVisibility({
                        opacityProperty: true,
                        visibilityProperty: true,
                    })
                )
            }
            const bodyReady = Boolean(
                article?.getClientRects().length &&
                !article.querySelector('[data-offline-loading]') &&
                (article.textContent?.trim() ||
                    Array.from(article.querySelectorAll('img')).some(
                        isReadyImage
                    ))
            )
            const korean = document.documentElement.lang.split('-')[0] === 'ko'
            const font = Array.from(document.fonts).find((face) =>
                /^["']?notoSansKr["']?$/i.test(face.family)
            )
            const grid = article?.closest('.article-content-grid')
            const scope = grid ?? document
            const panel = Array.from(
                scope.querySelectorAll(
                    '[data-testid="article-mobile-toc"] details, .article-content-grid > aside details'
                )
            ).find((el) => el.getClientRects().length)
            const links = panel?.querySelectorAll('nav a[data-toc-depth]')
            const current = panel?.querySelectorAll(
                'nav a[aria-current="location"]'
            )
            // Older deployments have the conditional TOC wrappers but no count.
            const count = grid?.getAttribute('data-toc-count')
            const expected = count == null ? null : Number(count)
            let hasTargets = expected !== 0
            if (expected === null) {
                const wrapper = scope.querySelector(
                    '[data-testid="article-mobile-toc"], .article-content-grid > aside[data-reading-secondary]'
                )
                // Remote HTML can retain an ID on a heading excluded for empty text.
                hasTargets =
                    Boolean(wrapper) ||
                    Array.from(
                        article?.querySelectorAll('h2[id],h3[id],h4[id]') ?? []
                    ).some((heading) => heading.textContent?.trim())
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
