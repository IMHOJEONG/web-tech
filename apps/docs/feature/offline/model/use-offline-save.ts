import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
    listenForOfflineArticleContext,
    sendOfflineMessage,
    type OfflineSnapshot,
} from './offline-client'
import {
    getOfflineFailure,
    OfflineOperationError,
    type OfflineFailure,
} from './offline-error'
import {
    buildOfflineSnapshot,
    isOfflineArticleLoading,
} from './offline-snapshot'
import { offlineLibraryChanged } from './use-offline-count'

type OfflineSaveStatus =
    | { kind: 'idle' }
    | { kind: 'saving' }
    | { kind: 'saved'; missingImages: number }
    | { kind: 'failed'; failure: OfflineFailure }

const subscribe = () => () => {}
const capabilities = () =>
    window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window
const serverCapabilities = () => false

function getArticle(section: HTMLElement | null) {
    return section
        ?.closest('main')
        ?.querySelector<HTMLElement>('[data-offline-content]')
}

export function useOfflineSave({
    path,
    title,
    locale,
}: Pick<OfflineSnapshot, 'path' | 'title' | 'locale'>) {
    const supported = useSyncExternalStore(
        subscribe,
        capabilities,
        serverCapabilities
    )
    const sectionRef = useRef<HTMLElement>(null)
    const [articleReady, setArticleReady] = useState(false)
    const [hasSavedCopy, setHasSavedCopy] = useState(false)
    const [status, setStatus] = useState<OfflineSaveStatus>({ kind: 'idle' })

    useEffect(() => {
        if (!supported) return
        const root = getArticle(sectionRef.current)
        if (!root) return

        // The save controls can hydrate before Suspense replaces the article skeleton.
        const syncReady = () => setArticleReady(!isOfflineArticleLoading(root))
        const observer = new MutationObserver(syncReady)
        observer.observe(root, {
            childList: true,
            subtree: true,
            attributeFilter: ['data-offline-loading'],
        })
        syncReady()
        return () => observer.disconnect()
    }, [path, supported])

    useEffect(() => {
        if (!supported) return

        let active = true
        const stopContext = listenForOfflineArticleContext(path)
        void sendOfflineMessage('list')
            .then((articles) => {
                if (active)
                    setHasSavedCopy(
                        articles.some((article) => article.path === path)
                    )
            })
            .catch(() => {})
        return () => {
            active = false
            stopContext()
        }
    }, [path, supported])

    async function save() {
        if (status.kind === 'saving' || !supported) return
        setStatus({ kind: 'saving' })
        try {
            const root = getArticle(sectionRef.current)
            if (!root) throw new OfflineOperationError('snapshot', 'snapshot')
            const snapshot = await buildOfflineSnapshot(root, {
                path,
                title,
                locale,
            })
            const articles = await sendOfflineMessage(
                'save',
                { snapshot },
                true
            )
            if (!articles.some((article) => article.path === path))
                throw new OfflineOperationError(
                    'confirmation',
                    'storage-confirmation'
                )
            setHasSavedCopy(true)
            window.dispatchEvent(new Event(offlineLibraryChanged))
            setStatus({ kind: 'saved', missingImages: snapshot.missingImages })
        } catch (error) {
            setStatus({
                kind: 'failed',
                failure: getOfflineFailure(error, 'snapshot'),
            })
        }
    }

    return { sectionRef, supported, articleReady, hasSavedCopy, status, save }
}
