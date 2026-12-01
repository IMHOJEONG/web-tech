import fs from 'node:fs'
import path from 'node:path'
import { writeSyntheticCorpus } from '../../../scripts/prepare-ci-docs-content.mts'
import {
    assertSyntheticPreviewEnvironment,
    getContentDeliveryMode,
    isDefaultVercelPreview,
} from '../lib/content-delivery-mode.ts'
import { getSyntheticPreviewRoot } from '../lib/local-content-paths.ts'

export function prepareSyntheticPreview(
    appRoot: string,
    env: Record<string, string | undefined>
) {
    const mode =
        isDefaultVercelPreview(env) &&
        !env.DOCS_CONTENT_SOURCE?.trim() &&
        !env.DOCS_PRIVATE_CONTENT_SSH_KEY
            ? 'synthetic-preview'
            : getContentDeliveryMode(env)
    if (mode !== 'synthetic-preview') return false

    assertSyntheticPreviewEnvironment(env)

    const root = getSyntheticPreviewRoot(fs.realpathSync(appRoot))
    const parent = path.dirname(root)
    fs.mkdirSync(parent, { recursive: true })
    if (fs.realpathSync(parent) !== parent) {
        throw new Error(
            'Refusing to write synthetic content through a linked directory'
        )
    }
    fs.mkdirSync(root)
    writeSyntheticCorpus(root, false)
    env.DOCS_CONTENT_SOURCE = mode
    return true
}
