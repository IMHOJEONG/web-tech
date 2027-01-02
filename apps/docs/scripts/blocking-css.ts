// Passed directly to Playwright. Keep this function self-contained in the page.
export function readBlockingCss() {
    const [navigation] = performance.getEntriesByType(
        'navigation'
    ) as (PerformanceNavigationTiming & {
        finalResponseHeadersStart?: number
    })[]
    const finalHeaders = navigation?.finalResponseHeadersStart
    const resources = performance.getEntriesByType(
        'resource'
    ) as (PerformanceResourceTiming & { renderBlockingStatus?: string })[]

    // Resource Timing exposes fetch start, not the instant the parser saw a link.
    const blockingCss = resources
        .filter(
            (r) =>
                r.renderBlockingStatus === 'blocking' &&
                /^[^?#]+\.css(?:[?#]|$)/i.test(r.name)
        )
        .map((r) => {
            const { startTime, requestStart, responseStart, responseEnd } = r
            const elapsed = (start: number, end: number) =>
                start > 0 && end >= start ? end - start : null
            return {
                startMs: startTime,
                fromFinalHeadersMs: finalHeaders
                    ? startTime - finalHeaders
                    : null,
                beforeRequestMs: elapsed(startTime, requestStart),
                waitMs: elapsed(requestStart, responseStart),
                receiveMs: elapsed(responseStart, responseEnd),
                endMs: responseEnd,
                encodedBytes: r.encodedBodySize || null,
            }
        })
        .sort((a, b) => a.endMs - b.endMs)

    return {
        blockingCss,
        lastBlockingCssEndMs: blockingCss.at(-1)?.endMs || null,
    }
}
