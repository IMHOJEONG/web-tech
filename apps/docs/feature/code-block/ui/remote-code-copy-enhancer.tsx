'use client'

import { useEffect } from 'react'
import { useLocale } from 'next-intl'
import { getCodeCopyLabels } from '../lib/code-copy-labels'
import { bindCodeWrap, codeWrapLabel } from './code-wrap'
import {
    copyCodeToClipboard,
    scheduleCodeCopyReset,
    type CodeCopyStatus,
} from '../lib/code-copy'

const REMOTE_CODE_COPY_BUTTON_ATTRIBUTE = 'data-remote-code-copy-button'

function createRemoteCodeCopyButton(code: string, locale: string) {
    const button = document.createElement('button')
    const labels = getCodeCopyLabels(locale)

    button.type = 'button'
    button.className = 'mdx-code-copy-button mdx-code-copy-button--remote'
    button.setAttribute(REMOTE_CODE_COPY_BUTTON_ATTRIBUTE, 'true')
    button.setAttribute('aria-live', 'polite')
    let cancelReset: (() => void) | undefined
    let active = true
    const showStatus = (status: CodeCopyStatus) => {
        button.textContent = labels[status].text
        button.setAttribute('aria-label', labels[status].announcement)
        button.dataset.copyState = status
    }
    showStatus('idle')

    const handleClick = async () => {
        const result = await copyCodeToClipboard(code)
        if (!active || !result) return

        showStatus(result)
        // Each remote copy completion restarts feedback, even for the same status.
        cancelReset?.()
        cancelReset = scheduleCodeCopyReset(() => showStatus('idle'))
    }

    button.addEventListener('click', handleClick)

    return {
        button,
        cleanup: () => {
            active = false
            cancelReset?.()
            button.removeEventListener('click', handleClick)
            button.remove()
        },
    }
}

export function RemoteCodeCopyEnhancer() {
    const locale = useLocale()
    useEffect(() => {
        const cleanups: Array<() => void> = []
        const codeFrames = document.querySelectorAll<HTMLElement>(
            '.mdx-wrapper .mdx-code-frame'
        )

        codeFrames.forEach((codeFrame) => {
            if (codeFrame.querySelector('.mdx-code-copy-button')) {
                return
            }

            const codeElement = codeFrame.querySelector<HTMLElement>('pre code')
            // The full pre precedes the preview and may be inside closed details.
            const code = codeElement?.textContent ?? ''

            if (!code.trim()) {
                return
            }

            const { button, cleanup } = createRemoteCodeCopyButton(code, locale)

            const actions = document.createElement('div')
            actions.className = 'mdx-code-actions'
            const wrap = document.createElement('button')
            wrap.type = 'button'
            wrap.className = 'mdx-code-wrap-button'
            wrap.textContent = codeWrapLabel(locale)
            actions.append(wrap, button)
            codeFrame.prepend(actions)
            const unbind = bindCodeWrap(wrap)
            cleanups.push(() => {
                unbind?.()
                cleanup()
                actions.remove()
            })
        })

        return () => {
            cleanups.forEach((cleanup) => cleanup())
        }
    }, [locale])

    return null
}
