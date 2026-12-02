import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}
const getClientSnapshot = () => true
const getServerSnapshot = () => false

export function useIsHydrated() {
    // Keep the server and initial hydration render inert until React can handle input.
    return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot)
}
