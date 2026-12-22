import { lazy, Suspense, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { useActiveHeading } from '../../widgets/article-toc/model/use-active-heading'

let release: () => void
const pending = new Promise<void>((resolve) => {
    release = resolve
})
const Body = lazy(async () => {
    await pending
    return {
        default: () => (
            <>
                <h2 id="first">First</h2>
                <div style={{ height: '120vh' }} />
                <h2 id="second">Second</h2>
                <div style={{ height: '120vh' }} />
            </>
        ),
    }
})

function Lab() {
    const current = useActiveHeading('["#first","#second"]')
    const trigger = useRef<HTMLButtonElement>(null)
    useEffect(() => {
        // Release the body only after the active-heading effect has subscribed.
        if (trigger.current) trigger.current.dataset.ready = 'true'
    }, [])
    return (
        <main id="main-content">
            <button ref={trigger} onClick={() => release()}>
                Release
            </button>
            <output>{current ?? 'pending'}</output>
            <article className="mdx-wrapper" data-offline-content>
                <Suspense fallback={<div data-offline-loading>Loading</div>}>
                    <Body />
                </Suspense>
            </article>
        </main>
    )
}

createRoot(document.getElementById('lab')!).render(<Lab />)
