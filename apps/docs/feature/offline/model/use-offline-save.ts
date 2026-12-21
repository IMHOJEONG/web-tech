import { useEffect, useState, useSyncExternalStore } from 'react'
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
import { buildOfflineSnapshot } from './offline-snapshot'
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
    const [hasSavedCopy, setHasSavedCopy] = useState(false)
    const [status, setStatus] = useState<OfflineSaveStatus>({ kind: 'idle' })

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
            const root = document.querySelector<HTMLElement>(
                '[data-offline-content]'
            )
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

    return { supported, hasSavedCopy, status, save }
}
