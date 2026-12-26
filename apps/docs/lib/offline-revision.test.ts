import assert from 'node:assert/strict'
import { test } from 'node:test'
import { offlineArticleRevision } from './offline-revision.ts'

test('the same published source has a stable per-article revision', () => {
    const input = {
        title: '합성 글',
        content: 'Synthetic body',
        date: '2026-01-01',
    }
    const version = offlineArticleRevision(input)
    assert.match(version, /^[a-f0-9]{64}$/)
    const reissued = { ...input, date: '2026-02-02' }
    assert.equal(offlineArticleRevision(reissued), version)
    assert.equal(
        offlineArticleRevision({ ...input, contentFormat: 'mdx' }),
        version
    )
    assert.notEqual(
        offlineArticleRevision({ ...input, contentFormat: 'html' }),
        version
    )
    assert.notEqual(
        offlineArticleRevision({ ...input, title: 'Edited' }),
        version
    )
    assert.notEqual(
        offlineArticleRevision({ ...input, content: 'Updated' }),
        version
    )
})
