import fs from 'fs'
import path from 'path'
import {
    getContentDeliveryMode,
    getPrivateContentRevision,
} from './content-delivery-mode.ts'

function hasLocalContentDirectory(root: string) {
    return (
        fs.existsSync(path.join(root, 'data')) ||
        fs.existsSync(path.join(root, 'category'))
    )
}

export function getPrivateContentRoot(root: string, revision: string) {
    if (!/^[a-f0-9]{40}$/.test(revision)) {
        throw new Error('Invalid content revision')
    }
    return path.join(root, '.generated-content', revision)
}

export function getSyntheticPreviewRoot(root: string) {
    return path.join(root, '.generated-content', 'synthetic-preview')
}

export function resolveLocalContentRoot(
    cwd = process.cwd(),
    revision = getPrivateContentRevision()
) {
    const candidates = [cwd, path.join(cwd, 'apps/docs')]

    if (getContentDeliveryMode() === 'synthetic-preview') {
        const root = candidates
            .map(getSyntheticPreviewRoot)
            .find((candidate) =>
                ['data', 'category'].every((name) =>
                    fs.existsSync(path.join(candidate, name))
                )
            )
        if (!root)
            throw new Error('Prepared synthetic Preview content is missing')
        return root
    }

    if (revision) {
        const root = candidates
            .map((candidate) => getPrivateContentRoot(candidate, revision))
            .find(hasLocalContentDirectory)
        if (!root) throw new Error('Prepared private content is missing')
        return root
    }

    return (
        candidates.find((candidate) => hasLocalContentDirectory(candidate)) ??
        cwd
    )
}

export function getLocalDataDirectory() {
    return path.join(resolveLocalContentRoot(), 'data')
}

export function getLocalCategoryDirectory() {
    return path.join(resolveLocalContentRoot(), 'category')
}

export function getLocalContentDirectories(cwd = process.cwd()) {
    const root = resolveLocalContentRoot(cwd)

    return [path.join(root, 'data'), path.join(root, 'category')]
}

export function toLocalContentFileName(filePath: string) {
    return path
        .relative(resolveLocalContentRoot(), filePath)
        .replace(/\.(mdx|md)$/i, '')
}
