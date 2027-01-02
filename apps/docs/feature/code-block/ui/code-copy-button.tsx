'use client'

import { Check, Copy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocale } from 'next-intl'
import { cn } from '@web-tech/ui/lib/utils'
import { getCodeCopyLabels } from '../lib/code-copy-labels'
import { bindCodeWrap, codeWrapLabel } from './code-wrap'
import {
    copyCodeToClipboard,
    scheduleCodeCopyReset,
    type CodeCopyStatus,
} from '../lib/code-copy'

interface CodeCopyButtonProps {
    code: string
    className?: string
}

export function CodeCopyButton({ code, className }: CodeCopyButtonProps) {
    const locale = useLocale()
    const [status, setStatus] = useState<CodeCopyStatus>('idle')
    const label = getCodeCopyLabels(locale)[status]

    useEffect(() => {
        if (status === 'idle') {
            return
        }

        return scheduleCodeCopyReset(() => setStatus('idle'))
    }, [status])

    const handleCopy = async () => {
        const result = await copyCodeToClipboard(code)
        if (result) setStatus(result)
    }

    return (
        <div className="mdx-code-actions">
            <button
                type="button"
                className="mdx-code-wrap-button"
                hidden
                ref={bindCodeWrap}
            >
                {codeWrapLabel(locale)}
            </button>
            <button
                type="button"
                className={cn('mdx-code-copy-button', className)}
                data-copy-state={status}
                onClick={handleCopy}
                aria-label={label.announcement}
            >
                {status === 'copied' ? (
                    <Check className="size-3.5" aria-hidden="true" />
                ) : (
                    <Copy className="size-3.5" aria-hidden="true" />
                )}
                <span aria-live="polite">{label.text}</span>
            </button>
        </div>
    )
}
