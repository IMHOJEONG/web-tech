'use client'

import { Minus, Plus, X, ZoomIn } from 'lucide-react'
import { useLocale } from 'next-intl'
import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import styles from './zoomable-image.module.css'

type ImageProps = { src: string; alt: string }
type Point = { x: number; y: number }

export function ZoomableImage({
    src,
    alt,
    children,
}: ImageProps & { children: ReactNode }) {
    const [point, setPoint] = useState<Point | null>(null)
    const label = useLocale() === 'en' ? 'Enlarge image' : '이미지 확대'

    return (
        <span className={styles.preview}>
            {children}
            <button
                type="button"
                aria-haspopup="dialog"
                aria-label={`${label}: ${alt}`}
                className={styles.trigger}
                onClick={(event) => {
                    // WebKit doesn't focus tapped buttons. Give the dialog a return target.
                    event.currentTarget.focus({ preventScroll: true })
                    const rect = event.currentTarget.getBoundingClientRect()
                    // Keyboard activation has no pointer position.
                    setPoint(
                        event.detail === 0
                            ? { x: 0, y: 0 }
                            : {
                                  x: (event.clientX - rect.left) / rect.width,
                                  y: (event.clientY - rect.top) / rect.height,
                              }
                    )
                }}
            >
                <ZoomIn size={18} aria-hidden />
            </button>
            {point &&
                createPortal(
                    <ImageViewer
                        src={src}
                        alt={alt}
                        point={point}
                        onClose={() => setPoint(null)}
                    />,
                    document.body
                )}
        </span>
    )
}

function ImageViewer({
    src,
    alt,
    point,
    onClose,
}: ImageProps & {
    point: Point
    onClose: () => void
}) {
    const en = useLocale() === 'en'
    const dialog = useRef<HTMLDialogElement>(null)
    const viewport = useRef<HTMLDivElement>(null)
    const [scale, setScale] = useState(() => (window.innerWidth < 640 ? 3 : 1))
    const center = useRef(point)
    const drag = useRef<Point | null>(null)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        const el = dialog.current!
        el.showModal()
        return () => el.close()
    }, [])

    function positionImage() {
        const box = viewport.current
        if (!box) return
        box.scrollLeft =
            box.scrollWidth * center.current.x - box.clientWidth / 2
        box.scrollTop =
            box.scrollHeight * center.current.y - box.clientHeight / 2
    }

    useLayoutEffect(positionImage, [scale])

    function zoom(next: number) {
        const box = viewport.current!
        center.current = {
            x: (box.scrollLeft + box.clientWidth / 2) / box.scrollWidth,
            y: (box.scrollTop + box.clientHeight / 2) / box.scrollHeight,
        }
        setScale(next)
    }

    return (
        <dialog
            ref={dialog}
            className={styles.viewer}
            aria-label={en ? 'Image viewer' : '이미지 확대 보기'}
            onClose={(event) => {
                // A queued close from a Strict Mode effect cleanup can arrive after reopening.
                if (!event.currentTarget.open) onClose()
            }}
        >
            <div className={styles.bar}>
                <button
                    type="button"
                    disabled={scale === 1}
                    aria-label={en ? 'Zoom out' : '축소'}
                    onClick={() => zoom(scale - 1)}
                >
                    <Minus aria-hidden size={20} />
                </button>
                <output>{scale}×</output>
                <button
                    type="button"
                    disabled={scale === 5}
                    aria-label={en ? 'Zoom in' : '확대'}
                    onClick={() => zoom(scale + 1)}
                >
                    <Plus aria-hidden size={20} />
                </button>
                <button type="button" onClick={() => zoom(1)}>
                    {en ? 'Fit' : '화면 맞춤'}
                </button>
                <button
                    className={styles.close}
                    type="button"
                    onClick={() => dialog.current?.close()}
                    aria-label={en ? 'Close' : '닫기'}
                >
                    <X size={24} aria-hidden />
                </button>
            </div>
            <div
                ref={viewport}
                className={styles.canvas}
                tabIndex={0}
                role="region"
                aria-label={
                    en
                        ? 'Scroll to explore the image'
                        : '스크롤하여 이미지 살펴보기'
                }
                onClick={(e) => {
                    if (e.target === e.currentTarget) dialog.current?.close()
                }}
            >
                {failed ? (
                    <p role="alert">
                        {en
                            ? 'Image unavailable'
                            : '이미지를 불러올 수 없습니다.'}
                    </p>
                ) : (
                    // eslint-disable-next-line @next/next/no-img-element -- Read the original instead of the mobile thumbnail.
                    <img
                        src={src}
                        alt={alt}
                        draggable={false}
                        onPointerDown={(e) => {
                            if (e.pointerType !== 'mouse' || e.button !== 0)
                                return
                            drag.current = { x: e.clientX, y: e.clientY }
                            e.currentTarget.setPointerCapture(e.pointerId)
                        }}
                        onPointerMove={(e) => {
                            if (!drag.current || e.pointerType !== 'mouse')
                                return
                            viewport.current?.scrollBy(
                                drag.current.x - e.clientX,
                                drag.current.y - e.clientY
                            )
                            drag.current = { x: e.clientX, y: e.clientY }
                        }}
                        onLostPointerCapture={() => {
                            drag.current = null
                        }}
                        style={{ width: `${scale * 100}%` }}
                        onLoad={positionImage}
                        onError={() => setFailed(true)}
                    />
                )}
            </div>
        </dialog>
    )
}
