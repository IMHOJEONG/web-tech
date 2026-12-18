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
        let line = y
        for (const offset of [0, 12, -12, 28, -28, 56, -56]) {
            line = y + offset
            const hit = document.elementFromPoint(x, line)
            if (
                offset === 0 &&
                hit instanceof HTMLImageElement &&
                article.contains(hit)
            ) {
                return captureImagePosition(hit, y)
            }
            const candidate = hit?.closest<HTMLElement>(
                'p, pre, li, h1, h2, h3, h4, h5, h6, blockquote, figure, tr'
            )
            if (candidate && article.contains(candidate)) {
                block = candidate
                break
            }
        }
        if (!block) return null

        const caret = document.caretPositionFromPoint?.(x, line)
        const range = caret
            ? document.createRange()
            : document.caretRangeFromPoint?.(x, line)
        if (caret) range?.setStart(caret.offsetNode, caret.offset)
        const anchor =
            range &&
            block.contains(range.startContainer) &&
            range.getClientRects().length
                ? range
                : block
        const top = anchor.getBoundingClientRect().top
        return {
            block,
            restore() {
                if (!block?.isConnected) return
                window.scrollBy({
                    top: anchor.getBoundingClientRect().top - top,
                    behavior: 'instant',
                })
            },
        }
    } finally {
        toolbar.style.removeProperty('pointer-events')
    }
}
