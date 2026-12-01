export type CodeCopyStatus = 'idle' | 'copied' | 'error'

export async function copyCodeToClipboard(
    code: string,
    writeText: (text: string) => Promise<void> = (text) =>
        navigator.clipboard.writeText(text)
): Promise<Exclude<CodeCopyStatus, 'idle'> | null> {
    if (!code.trim()) return null

    try {
        await writeText(code)
        return 'copied'
    } catch {
        return 'error'
    }
}

export function scheduleCodeCopyReset(reset: () => void) {
    const timer = setTimeout(reset, 1600)
    return () => clearTimeout(timer)
}
