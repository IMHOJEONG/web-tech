export function codeWrapLabel(locale: string) {
    return locale === 'en' ? 'Wrap' : '줄바꿈'
}

// MDX and enhanced HTML share the same native button and disclosure behavior.
export function bindCodeWrap(button: HTMLButtonElement | null) {
    const frame = button?.closest('.mdx-code-frame')
    if (!button || !frame) return

    const reader = frame.closest('[data-reading-mode]')
    const disclosure = frame.querySelector('details')
    const blocks = frame.querySelectorAll('pre')
    const update = () => {
        const block =
            disclosure && !disclosure.open
                ? frame.querySelector('.mdx-code-preview')
                : blocks[0]
        const wrapped = frame.hasAttribute('data-wrap-code')
        const overflows =
            block &&
            block.clientWidth > 0 &&
            block.scrollWidth > block.clientWidth
        // Keep the control available to undo wrapping after overflow disappears.
        button.hidden =
            !!reader?.hasAttribute('data-wrap-code') || (!wrapped && !overflows)
        button.setAttribute('aria-pressed', String(wrapped))
    }
    const toggle = () => {
        frame.toggleAttribute('data-wrap-code')
        update()
    }

    const resize = new ResizeObserver(update)
    blocks.forEach((block) => resize.observe(block))
    const settings = new MutationObserver(update)
    if (reader)
        settings.observe(reader, {
            attributeFilter: ['data-wrap-code', 'data-reading-font'],
        })
    disclosure?.addEventListener('toggle', update)
    document.fonts.addEventListener('loadingdone', update)
    button.addEventListener('click', toggle)
    update()
    return () => {
        resize.disconnect()
        settings.disconnect()
        disclosure?.removeEventListener('toggle', update)
        document.fonts.removeEventListener('loadingdone', update)
        button.removeEventListener('click', toggle)
        frame.removeAttribute('data-wrap-code')
    }
}
