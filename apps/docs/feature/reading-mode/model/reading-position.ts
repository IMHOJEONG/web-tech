function captureImagePosition(image: HTMLImageElement, y: number) {
    const before = image.getBoundingClientRect()
    if (!before.height) return null
    // Leaving focus mode can change both the column width and the image height.
    const fraction = (y - before.top) / before.height
    return {
        block: null,
        restore() {
            if (!image.isConnected) return
            const after = image.getBoundingClientRect()
            if (!after.height) return
            window.scrollBy({
                top: after.top + after.height * fraction - y,
                behavior: 'instant',
            })
        },
    }
}

// A narrow diagram can cross the reading line without covering its center.
function imageOnLine(article: Element, x: number, y: number) {
    let nearest: HTMLImageElement | null = null
    let distance = Infinity
    for (const image of article.querySelectorAll('img')) {
        const rect = image.getBoundingClientRect()
        if (y < rect.top || y >= rect.bottom || !rect.width) continue
        const center = rect.left + rect.width / 2
        const delta = Math.abs(center - x)
        if (
            delta < distance &&
            document.elementFromPoint(center, y) === image
        ) {
            nearest = image
            distance = delta
        }
    }
    return nearest
}

function caretRange(x: number, y: number) {
    const caret = document.caretPositionFromPoint?.(x, y)
    if (!caret) return document.caretRangeFromPoint?.(x, y)
    const range = document.createRange()
    range.setStart(caret.offsetNode, caret.offset)
    range.collapse(true)
    return range
}

// Keep a live position only for the next layout, never across visits.
export function captureReadingPosition(toolbar: HTMLElement) {
    const article = toolbar.parentElement?.querySelector(
        '[data-offline-content]'
    )
    if (!article || window.scrollY === 0) return null

    const bounds = article.getBoundingClientRect()
    const x = bounds.left + bounds.width / 2
    const y = window.innerHeight / 2
    if (bounds.top > y || bounds.bottom < y) return null

    // Hit-test the page behind the settings panel without moving focus.
    toolbar.style.pointerEvents = 'none'
    try {
        // The midpoint often falls in a paragraph margin. Probe nearby lines
        // rather than measuring every paragraph in a long article.
        let block: HTMLElement | null = null
        let fallback: Range | null = null
        let anchor: Range | HTMLElement | null = null
        for (const offset of [0, 12, -12, 28, -28, 56, -56]) {
            const line = y + offset
            const hit = document.elementFromPoint(x, line)
            if (!hit || !article.contains(hit)) continue
            if (offset === 0 && hit instanceof HTMLImageElement)
                return captureImagePosition(hit, y)
            const candidate = hit.closest<HTMLElement>(
                'p, pre, li, h1, h2, h3, h4, h5, h6, blockquote, figure, tr'
            )
            const range = caretRange(x, line)
            const rect = range?.getBoundingClientRect()
            // In a gap the browser may snap the caret to a distant character.
            const onText =
                range &&
                rect &&
                rect.height &&
                range.startContainer instanceof Text &&
                hit.contains(range.startContainer) &&
                rect.top <= line &&
                line <= rect.bottom &&
                Math.abs(rect.left - x) <= rect.height
            if (offset === 0) {
                if (onText) {
                    anchor = range
                    block =
                        candidate && article.contains(candidate)
                            ? candidate
                            : null
                    break
                }
                const image = imageOnLine(article, x, y)
                if (image) return captureImagePosition(image, y)
            }
            if (candidate && article.contains(candidate)) {
                block = candidate
                anchor =
                    range &&
                    block.contains(range.startContainer) &&
                    range.getClientRects().length
                        ? range
                        : block
                break
            }
            if (onText && !fallback) fallback = range
        }
        const point = anchor ?? fallback
        if (!point) return null
        const top = point.getBoundingClientRect().top
        return {
            block,
            restore() {
                const node =
                    point instanceof Range ? point.startContainer : point
                if (!article.isConnected || !article.contains(node)) return
                window.scrollBy({
                    top: point.getBoundingClientRect().top - top,
                    behavior: 'instant',
                })
            },
        }
    } finally {
        toolbar.style.removeProperty('pointer-events')
    }
}
