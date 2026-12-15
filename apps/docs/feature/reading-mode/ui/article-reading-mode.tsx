'use client'

import { BookOpenText } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useId, useRef, useState, type ReactNode } from 'react'
import { MainContent } from '~/shared/ui/main-content'
import {
    defaultReadingPreferences,
    fontSizes,
    lineSpacings,
    loadReadingPreferences,
    saveReadingPreferences,
    type ReadingPreferences,
} from '../model/reading-preferences'

export function ArticleReadingMode({
    className,
    children,
}: {
    className: string
    children: ReactNode
}) {
    const t = useTranslations('articleDetail.readingMode')
    const [active, setActive] = useState(false)
    const [preferences, setPreferences] = useState(defaultReadingPreferences)
    const toggle = useRef<HTMLButtonElement>(null)
    const settingsId = useId()
    const legends = {
        fontSize: t('fontSize'),
        lineSpacing: t('lineSpacing'),
    }

    function renderOptions<K extends keyof ReadingPreferences>(
        key: K,
        values: readonly ReadingPreferences[K][],
        label: (value: ReadingPreferences[K]) => string
    ) {
        return (
            <fieldset>
                <legend>{legends[key]}</legend>
                <div className="article-reader-options">
                    {values.map((value) => (
                        <label key={value}>
                            <input
                                type="radio"
                                name={`${settingsId}-${key}`}
                                checked={preferences[key] === value}
                                onChange={() => {
                                    const next = {
                                        ...preferences,
                                        [key]: value,
                                    }
                                    setPreferences(next)
                                    saveReadingPreferences(next)
                                }}
                            />
                            {label(value)}
                        </label>
                    ))}
                </div>
            </fieldset>
        )
    }

    return (
        <MainContent
            className={className}
            data-reading-mode={active ? 'on' : 'off'}
            data-reading-font={active ? preferences.fontSize : undefined}
            data-reading-spacing={active ? preferences.lineSpacing : undefined}
        >
            <div className="article-reader-toolbar">
                <button
                    type="button"
                    ref={toggle}
                    className="article-reader-toggle"
                    aria-pressed={active}
                    onClick={() => {
                        if (!active) setPreferences(loadReadingPreferences())
                        setActive(!active)
                    }}
                >
                    <BookOpenText size={18} aria-hidden="true" />
                    {t('toggle')}
                </button>
                {active && (
                    <details className="article-reader-settings">
                        <summary>{t('settings')}</summary>
                        {renderOptions(
                            'fontSize',
                            fontSizes,
                            (size) => `${size}%`
                        )}
                        {renderOptions('lineSpacing', lineSpacings, (spacing) =>
                            t(spacing)
                        )}
                    </details>
                )}
            </div>
            {children}
            {active && (
                <button
                    type="button"
                    className="article-reader-toggle"
                    onClick={() => {
                        setActive(false)
                        toggle.current?.focus()
                    }}
                >
                    {t('exit')}
                </button>
            )}
        </MainContent>
    )
}
