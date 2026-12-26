import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import {
    listenForOfflineArticleContext,
    sendOfflineMessage,
    type OfflineArticle,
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
    revision,
}: Pick<OfflineSnapshot, 'path' | 'title' | 'locale'> & { revision: string }) {
    const supported = useSyncExternalStore(
        subscribe,
        capabilities,
        serverCapabilities
    )
    const sectionRef = useRef<HTMLElement>(null)
    const [articleReady, setArticleReady] = useState(false)
    const [savedCopy, setSavedCopy] = useState<OfflineArticle>()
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
                // A slow initial list must not supersede a completed save.
                if (active)
                    setSavedCopy(
                        (current) =>
                            current ??
                            articles.find((article) => article.path === path)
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
                revision,
            })
            const articles = await sendOfflineMessage(
                'save',
                { snapshot },
                true
            )
            const saved = articles.find((article) => article.path === path)
            if (
                !saved ||
                (saved.revision !== undefined && saved.revision !== revision)
            )
                throw new OfflineOperationError(
                    'confirmation',
                    'storage-confirmation'
                )
            setSavedCopy(saved)
            window.dispatchEvent(new Event(offlineLibraryChanged))
            setStatus({ kind: 'saved', missingImages: snapshot.missingImages })
        } catch (error) {
            setStatus({
                kind: 'failed',
                failure: getOfflineFailure(error, 'snapshot'),
            })
        }
    }

    return { sectionRef, supported, articleReady, savedCopy, status, save }
}
