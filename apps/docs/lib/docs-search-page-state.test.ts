import assert from 'node:assert/strict'
import test from 'node:test'
import {
    resolveDocsSearchPageState,
    RECOMMENDED_SEARCH_TERMS,
} from './docs-search-page-state.ts'
import { resolveDocsIndexRequest } from '../widgets/docs-index/model/docs-index-request.ts'
import type { SearchData } from './get-search-data'

function createDoc(overrides: Partial<SearchData> = {}): SearchData {
    return {
        id: 'doc-1',
        title: 'React Suspense Guide',
        summary: 'Weighted search helps this show up first.',
        content: 'React suspense boundaries and async rendering.',
        slug: 'react-suspense-guide',
        fileName: 'data/react-suspense-guide',
        date: '2026-08-08',
        thumbnail: null,
        href: '/docs/web/react-suspense-guide',
        section: 'Web',
        contentSource: 'local',
        ...overrides,
    }
}

test('recommended search terms remain fixed for docs search entry points', () => {
    assert.deepEqual(RECOMMENDED_SEARCH_TERMS, [
        'React',
        'Astro',
        'Accessibility',
        'V8',
        'Node.js',
        'OS',
    ])
})

test('resolveDocsSearchPageState returns empty-all-docs when base docs index is empty', () => {
    const state = resolveDocsSearchPageState({
        keyword: undefined,
        docs: [],
    })

    assert.deepEqual(state, {
        mode: 'empty-all-docs',
    })
})

test('resolveDocsSearchPageState returns empty-search when keyword has no matches', () => {
    const state = resolveDocsSearchPageState({
        keyword: 'react',
        docs: [],
    })

    assert.deepEqual(state, {
        mode: 'empty-search',
        keyword: 'react',
    })
})

test('empty and whitespace queries use the same empty collection state', () => {
    for (const q of [undefined, '', '   ', '\t\n']) {
        const { keyword } = resolveDocsIndexRequest({ q })
        assert.deepEqual(resolveDocsSearchPageState({ keyword, docs: [] }), {
            mode: 'empty-all-docs',
        })
    }
})

test('an unavailable source stays distinct from an empty index or a valid search miss', () => {
    for (const keyword of [undefined, 'react']) {
        assert.deepEqual(
            resolveDocsSearchPageState({
                keyword,
                docs: [],
                remoteUnavailable: true,
            }),
            { mode: 'limited', docs: [] }
        )
    }
})

test('an unavailable source preserves the matching local results', () => {
    const docs = [createDoc()]
    assert.deepEqual(
        resolveDocsSearchPageState({
            keyword: 'react',
            docs,
            remoteUnavailable: true,
        }),
        { mode: 'limited', docs }
    )
})

test('whitespace queries still show available documents', () => {
    const docs = [createDoc()]
    const { keyword } = resolveDocsIndexRequest({ q: '   ' })
    assert.deepEqual(resolveDocsSearchPageState({ keyword, docs }), {
        mode: 'index',
        docs,
    })
})

test('resolveDocsSearchPageState returns index mode when query is missing', () => {
    const docs = [createDoc()]
    const state = resolveDocsSearchPageState({
        keyword: undefined,
        docs,
    })

    assert.deepEqual(state, {
        mode: 'index',
        docs,
    })
})

test('resolveDocsSearchPageState returns search-results with ranked docs when matches exist', () => {
    const rankedDocs = [
        createDoc({
            id: 'doc-1',
            slug: 'react-suspense-guide',
            href: '/docs/web/react-suspense-guide',
        }),
        createDoc({
            id: 'doc-2',
            slug: 'react-streaming-notes',
            title: 'React Streaming Notes',
            href: '/docs/web/react-streaming-notes',
        }),
    ]

    const state = resolveDocsSearchPageState({
        keyword: 'react',
        docs: rankedDocs,
    })

    assert.deepEqual(state, {
        mode: 'search-results',
        keyword: 'react',
        docs: rankedDocs,
    })
})
