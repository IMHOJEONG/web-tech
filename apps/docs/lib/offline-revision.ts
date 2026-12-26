import { createHash } from 'node:crypto'
import type { Metadata } from './document.types.ts'

// Compare article sources, not deployment IDs or the reader's local settings.
export function offlineArticleRevision({
    title,
    content,
    contentFormat = 'mdx',
}: Pick<Metadata, 'title' | 'content' | 'contentFormat'>) {
    return createHash('sha256')
        .update(JSON.stringify([contentFormat, title, content]))
        .digest('hex')
}
