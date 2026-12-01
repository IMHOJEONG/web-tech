import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveDocsIndexRequest } from './docs-index-request.ts'

test('search takes the first URL value, preserves filters and ignores explicit sort and page', () => {
    const request = resolveDocsIndexRequest({
        q: ['  React   Suspense  ', 'ignored'],
        section: [' web ', 'mobile'],
        sort: ['title', 'section'],
        tag: [' React ', 'nextjs'],
        collection: [' react-boundaries ', 'ignored'],
        page: ['4', '2'],
    })

    assert.deepEqual(request, {
        mode: 'search',
        keyword: 'React Suspense',
        controls: {
            section: 'web',
            sort: 'latest',
            tag: 'react',
            collection: 'react-boundaries',
        },
    })
})

test('an empty first query stays in browse mode with the requested sort and page', () => {
    assert.deepEqual(
        resolveDocsIndexRequest({
            q: ['  ', 'React'],
            section: ['mobile', 'web'],
            sort: ['title', 'latest'],
            page: ['2', '4'],
        }),
        {
            mode: 'browse',
            currentPage: 2,
            controls: { section: 'mobile', sort: 'title' },
        }
    )
})

test('browse preserves the default filter and existing parseInt page fallback', () => {
    for (const page of [undefined, [], '', '0', '-2', 'invalid']) {
        assert.deepEqual(
            resolveDocsIndexRequest({
                page,
                section: 'unknown',
                sort: 'oldest',
            }),
            {
                mode: 'browse',
                currentPage: 1,
                controls: { section: 'all', sort: 'latest' },
            }
        )
    }

    const request = resolveDocsIndexRequest({ page: '3extra' })
    assert.equal(request.mode === 'browse' && request.currentPage, 3)
})
