'use client'

import { BookOpenText, CaseSensitive, X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import {
    useEffect,
    useEffectEvent,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react'
import { MainContent } from '~/shared/ui/main-content'
import { captureReadingPosition } from '../model/reading-position'
import {
    defaultReadingPreferences,
    fontSizes,
    lineSpacings,
    loadReadingPreferences,
    saveReadingPreferences,
    type ReadingPreferences,
} from '~/shared/lib/reading-preferences'

export function ArticleReadingMode({
    className,
    children,
    focusToc,
}: {
    className: string
    children: ReactNode
    focusToc?: ReactNode
}) {
    const t = useTranslations('articleDetail.readingMode')
    const [active, setActive] = useState(false)
    const [preferences, setPreferences] = useState(defaultReadingPreferences)
    const toggle = useRef<HTMLButtonElement>(null)
    const toolbar = useRef<HTMLDivElement>(null)
    const returnToToolbar = useRef(false)
    const position = useRef<ReturnType<typeof captureReadingPosition>>(null)
    const settingsId = useId()
    const legends = {
        fontSize: t('fontSize'),
        lineSpacing: t('lineSpacing'),
    }

    function rememberPosition() {
        position.current =
            toolbar.current && captureReadingPosition(toolbar.current)
    }

    function changeSettings(next: ReadingPreferences) {
        rememberPosition()
        setPreferences(next)
        saveReadingPreferences(next)
    }

    function toggleMode() {
        rememberPosition()
        if (!active) setPreferences(loadReadingPreferences())
        setActive(!active)
    }

    useLayoutEffect(() => {
        const anchor = position.current
        position.current = null
        if (returnToToolbar.current) {
            returnToToolbar.current = false
            toggle.current?.focus({ preventScroll: true })
            toggle.current?.scrollIntoView({
                block: 'center',
                behavior: 'instant',
            })
            return
        }
        anchor?.restore()
        if (
            active ||
            !toggle.current ||
            toggle.current.getBoundingClientRect().top >= 0
        )
            return
        if (anchor?.block) {
            const { block } = anchor
            if (!block.hasAttribute('tabindex')) {
                block.tabIndex = -1
                block.addEventListener(
                    'blur',
                    () => block.removeAttribute('tabindex'),
                    { once: true }
                )
            }
            block.focus({ preventScroll: true })
        } else {
            toolbar.current?.parentElement?.focus({ preventScroll: true })
        }
    }, [active, preferences])

    const exit = useEffectEvent(toggleMode)
    useEffect(() => {
        const bar = toolbar.current
        if (!active || !bar) return
        const observer = new ResizeObserver(() => {
            bar.parentElement?.style.setProperty(
                '--reader-bar-height',
                `${bar.offsetHeight}px`
            )
        })
        observer.observe(bar)
        const closeOutside = (event: Event) => {
            // Tapping a label can briefly focus the tabIndex=-1 main before its input.
            if (event.type === 'focusin' && event.target === bar.parentElement)
                return
            for (const panel of bar.querySelectorAll<HTMLDetailsElement>(
                'details[open]'
            )) {
                if (
                    event.target instanceof Node &&
                    !panel.contains(event.target)
                )
                    panel.open = false
            }
        }
        const escape = (event: KeyboardEvent) => {
            if (
                event.key !== 'Escape' ||
                event.defaultPrevented ||
                event.isComposing ||
                event.repeat
            )
                return
            const panel = bar.querySelector<HTMLDetailsElement>('details[open]')
            if (panel) {
                panel.open = false
                panel.querySelector('summary')?.focus({ preventScroll: true })
            } else {
                toggle.current?.focus({ preventScroll: true })
                exit()
            }
        }
        document.addEventListener('pointerdown', closeOutside)
        document.addEventListener('focusin', closeOutside)
        document.addEventListener('keydown', escape)
        return () => {
            observer.disconnect()
            bar.parentElement?.style.removeProperty('--reader-bar-height')
            document.removeEventListener('pointerdown', closeOutside)
            document.removeEventListener('focusin', closeOutside)
            document.removeEventListener('keydown', escape)
        }
    }, [active])

    function renderOptions<K extends 'fontSize' | 'lineSpacing'>(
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
                                onChange={() =>
                                    changeSettings({
                                        ...preferences,
                                        [key]: value,
                                    })
                                }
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
            data-wrap-code={active && preferences.wrapCode ? '' : undefined}
        >
            <div ref={toolbar} className="article-reader-toolbar">
                <button
                    type="button"
                    ref={toggle}
                    className="article-reader-toggle"
                    aria-pressed={active}
                    title={active ? t('exit') : undefined}
                    onClick={toggleMode}
                >
                    {active ? (
                        <X size={18} aria-hidden="true" />
                    ) : (
                        <BookOpenText size={18} aria-hidden="true" />
                    )}
                    <span>{t('toggle')}</span>
                </button>
                {active && (
                    <details className="article-reader-settings">
                        <summary>
                            <CaseSensitive
                                className="hidden"
                                aria-hidden="true"
                            />
                            <span>{t('settings')}</span>
                        </summary>
                        <div className="article-reader-panel">
                            {renderOptions(
                                'fontSize',
                                fontSizes,
                                (size) => `${size}%`
                            )}
                            {renderOptions(
                                'lineSpacing',
                                lineSpacings,
                                (spacing) => t(spacing)
                            )}
                            <label className="article-reader-wrap">
                                <input
                                    type="checkbox"
                                    checked={preferences.wrapCode}
                                    onChange={(event) =>
                                        changeSettings({
                                            ...preferences,
                                            wrapCode: event.target.checked,
                                        })
                                    }
                                />
                                {t('wrapCode')}
                            </label>
                        </div>
                    </details>
                )}
                {active && focusToc}
            </div>
            {children}
            {active && (
                <button
                    type="button"
                    className="article-reader-toggle"
                    onClick={() => {
                        returnToToolbar.current = true
                        setActive(false)
                    }}
                >
                    {t('exit')}
                </button>
            )}
        </MainContent>
    )
}
