// A streamed body can arrive after the browser's initial fragment scroll.
export function restoreArticleFragment() {
    const hash = window.location.hash
    if (!hash) return
    let id: string
    try {
        id = decodeURIComponent(hash.slice(1))
    } catch {
        return
    }
    const body = document.querySelector('main article[data-offline-content]')
    if (!body) return
    let observer: MutationObserver | undefined
    let cancelled = false
    let frame = 0
    const events = [
        'wheel',
        'touchstart',
        'pointerdown',
        'keydown',
        'hashchange',
    ] as const
    const cancel = () => {
        cancelled = true
        observer?.disconnect()
        cancelAnimationFrame(frame)
        for (const event of events) window.removeEventListener(event, cancel)
    }
    for (const event of events)
        window.addEventListener(event, cancel, { passive: true })

    // Fonts can be ready while the MDX Suspense fallback is still mounted.
    const restore = () => {
        if (cancelled || body.querySelector('[data-offline-loading]')) return
        observer?.disconnect()
        void document.fonts.ready.then(() => {
            if (cancelled) return
            frame = requestAnimationFrame(() => {
                cancel()
                const target = document.getElementById(id)
                if (
                    window.location.hash !== hash ||
                    window.scrollY !== 0 ||
                    !target ||
                    !body.contains(target) ||
                    target.getBoundingClientRect().top < window.innerHeight
                )
                    return
                target.scrollIntoView({ block: 'start', behavior: 'instant' })
            })
        })
    }
    if (body.querySelector('[data-offline-loading]')) {
        observer = new MutationObserver(restore)
        observer.observe(body, { childList: true, subtree: true })
    } else restore()
    return cancel
}
