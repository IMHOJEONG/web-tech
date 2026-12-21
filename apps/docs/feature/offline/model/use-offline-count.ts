import { useEffect, useState } from 'react'

export const offlineLibraryChanged = 'heap-forge:offline-library-changed'
const articleCache = 'heap-forge-offline-articles-v1'

async function readCount() {
    // Opening a missing cache creates it, even if no article was ever saved.
    if (!(await caches.has(articleCache))) return 0
    const cache = await caches.open(articleCache)
    return (await cache.keys()).length
}

export function useOfflineCount() {
    const [count, setCount] = useState<number>()
    useEffect(() => {
        let revision = 0
        const refresh = () => {
            if (document.hidden) return
            const current = ++revision
            void readCount()
                .catch(() => undefined)
                .then((value) => {
                    if (revision === current) setCount(value)
                })
        }
        refresh()
        window.addEventListener(offlineLibraryChanged, refresh)
        window.addEventListener('pageshow', refresh)
        document.addEventListener('visibilitychange', refresh)
        return () => {
            revision++
            window.removeEventListener(offlineLibraryChanged, refresh)
            window.removeEventListener('pageshow', refresh)
            document.removeEventListener('visibilitychange', refresh)
        }
    }, [])
    return count
}
