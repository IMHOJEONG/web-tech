import assert from 'node:assert/strict'
import test from 'node:test'
import type { SearchData } from '~/lib/get-search-data'
import {
    shouldExcludeDocsIndex,
    resolveDocsIndexRequest,
} from './docs-index-request.ts'
import {
    applyDocsIndexControls,
    filterDocsIndexControls,
    getDocsIndexHref,
    getDocsIndexParams,
    suggestDocsOutsideFilters,
    resolveDocsIndexControls,
} from './docs-index-controls.ts'

function createDoc(overrides: Partial<SearchData> = {}): SearchData {
    return {
        id: 'doc-1',
        title: 'React Guide',
        summary: 'React rendering notes',
        content: 'React rendering notes',
        slug: 'react-guide',
        fileName: 'category/fe/react/react-guide',
        date: '2026-08-24',
        thumbnail: null,
        href: '/docs/category/fe/react/react-guide',
        section: 'Web',
        contentSource: 'local',
        ...overrides,
    }
}

test('GET form fields serialize exactly like shared URLs, without stale page or search sort', () => {
    const request = resolveDocsIndexRequest({
        q: ' C++ & 한글 ',
        section: 'web',
        tag: 'React',
        sort: 'title',
        page: '3',
    })
    const input = { ...request, overrides: { collection: 'react-boundaries' } }
    const params = getDocsIndexParams(input)
    assert.deepEqual(Object.fromEntries(params), {
        q: 'C++ & 한글',
        section: 'web',
        tag: 'react',
        collection: 'react-boundaries',
    })
    assert.equal('/docs?' + params, getDocsIndexHref(input))
})

test('exclude search and facet states but keep the index and plain pagination', () => {
    for (const params of [
        {},
        { q: '  ' },
        { page: '2' },
        { section: 'invalid' },
        { sort: 'latest' },
    ]) {
        assert.equal(
            shouldExcludeDocsIndex(resolveDocsIndexRequest(params)),
            false
        )
    }
    for (const params of [
        { q: 'React' },
        { section: 'web' },
        { sort: 'title' },
        { collection: 'browser-runtime' },
        { tag: 'absent' },
    ]) {
        assert.equal(
            shouldExcludeDocsIndex(resolveDocsIndexRequest(params)),
            true
        )
    }
})

test('suggestions rank partial matches without changing empty results or input order', () => {
    const docs = [
        createDoc({ id: 'none' }),
        createDoc({ id: 'tag', tags: ['REACT'] }),
        createDoc({ id: 'section', section: 'Mobile' }),
        createDoc({ id: 'both', section: 'Mobile', tags: ['react'] }),
    ]
    const filters = resolveDocsIndexControls({
        section: 'mobile',
        tag: 'React',
        collection: 'browser-runtime',
    })
    assert.deepEqual(filterDocsIndexControls(docs, filters), [])
    assert.deepEqual(
        suggestDocsOutsideFilters(docs, filters).map((d) => d.id),
        ['both', 'tag', 'section']
    )
    assert.equal(docs[0]?.id, 'none')
})

test('resolveDocsIndexControls falls back to safe defaults', () => {
    assert.deepEqual(
        resolveDocsIndexControls({
            section: 'unknown',
            sort: 'popular',
        }),
        {
            section: 'all',
            sort: 'latest',
        }
    )
})

test('applyDocsIndexControls filters by section', () => {
    const docs = [
        createDoc(),
        createDoc({
            id: 'doc-2',
            title: 'API Guide',
            slug: 'api-guide',
            section: 'Backend',
            contentSource: 'remote',
        }),
    ]

    const filtered = applyDocsIndexControls(docs, {
        section: 'backend',
        sort: 'latest',
    })

    assert.deepEqual(
        filtered.map((doc) => doc.id),
        ['doc-2']
    )
})

test('applyDocsIndexControls filters infrastructure documents', () => {
    const docs = [
        createDoc(),
        createDoc({
            id: 'infra-1',
            title: 'Container Health',
            slug: 'container-health',
            section: 'Infrastructure',
        }),
    ]

    const filtered = applyDocsIndexControls(docs, {
        section: 'infrastructure',
        sort: 'latest',
    })

    assert.deepEqual(
        filtered.map((doc) => doc.id),
        ['infra-1']
    )
})

test('filterDocsIndexControls keeps incoming order for search relevance', () => {
    const docs = [
        createDoc({ id: 'relevant-1', section: 'Web', contentSource: 'local' }),
        createDoc({
            id: 'relevant-2',
            section: 'Web',
            contentSource: 'local',
            date: '2026-08-01',
        }),
        createDoc({
            id: 'backend-1',
            section: 'Backend',
            contentSource: 'local',
        }),
    ]

    const filtered = filterDocsIndexControls(docs, {
        section: 'web',
        sort: 'title',
    })

    assert.deepEqual(
        filtered.map((doc) => doc.id),
        ['relevant-1', 'relevant-2']
    )
})

test('applyDocsIndexControls sorts by title when requested', () => {
    const docs = [
        createDoc({ id: 'b', title: 'Zeta' }),
        createDoc({ id: 'a', title: 'Alpha' }),
    ]

    const sorted = applyDocsIndexControls(docs, {
        section: 'all',
        sort: 'title',
    })

    assert.deepEqual(
        sorted.map((doc) => doc.id),
        ['a', 'b']
    )
})

test('getDocsIndexHref omits default controls from query string', () => {
    const controls = resolveDocsIndexControls({})

    assert.equal(getDocsIndexHref({ controls }), '/docs')
    assert.equal(
        getDocsIndexHref({
            controls,
            overrides: { section: 'web', sort: 'title' },
            page: 2,
        }),
        '/docs?page=2&section=web&sort=title'
    )
    assert.equal(
        getDocsIndexHref({
            controls,
            keyword: 'react suspense',
            overrides: { section: 'web' },
        }),
        '/docs?q=react+suspense&section=web'
    )
})
