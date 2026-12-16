export const fontSizes = ['100', '125', '150', '200'] as const
export const lineSpacings = ['standard', 'relaxed', 'wide'] as const

export type ReadingPreferences = {
    fontSize: (typeof fontSizes)[number]
    lineSpacing: (typeof lineSpacings)[number]
    wrapCode: boolean
}

export const defaultReadingPreferences: ReadingPreferences = {
    fontSize: '100',
    lineSpacing: 'standard',
    wrapCode: false,
}

const storageKey = 'heap-forge:reading-preferences'

export function loadReadingPreferences(): ReadingPreferences {
    try {
        const saved: Partial<ReadingPreferences> | null = JSON.parse(
            window.localStorage.getItem(storageKey) ?? 'null'
        )
        return {
            wrapCode: saved?.wrapCode === true,
            fontSize:
                saved?.fontSize && fontSizes.includes(saved.fontSize)
                    ? saved.fontSize
                    : defaultReadingPreferences.fontSize,
            lineSpacing:
                saved?.lineSpacing && lineSpacings.includes(saved.lineSpacing)
                    ? saved.lineSpacing
                    : defaultReadingPreferences.lineSpacing,
        }
    } catch {
        return defaultReadingPreferences
    }
}

export function saveReadingPreferences(preferences: ReadingPreferences) {
    try {
        window.localStorage.setItem(storageKey, JSON.stringify(preferences))
    } catch {
        // The current article remains adjustable when storage is blocked.
    }
}
