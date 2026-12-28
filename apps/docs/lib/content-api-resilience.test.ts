import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { inspect } from 'node:util'
import test from 'node:test'
import { build } from 'esbuild'
import ky from 'ky'
import { CONTENT_HTML_MAX_BYTES } from '@web-tech/docs-content-contract'
import type { Metadata } from './document.types.ts'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { writeSyntheticCorpus } from '../../../scripts/prepare-ci-docs-content.mts'

test('real content selection and search isolate remote failures from local documents', async (t) => {
    const originalCwd = process.cwd()
    const contentRoot = fs.mkdtempSync(
        path.join(os.tmpdir(), 'resilience-synthetic-')
    )
    writeSyntheticCorpus(contentRoot)
    process.chdir(contentRoot)
    t.after(() => {
        process.chdir(originalCwd)
        fs.rmSync(contentRoot, { recursive: true, force: true })
    })
    const keys: string[] = [
        'DOCS_CONTENT_SOURCE',
        'DOCS_PRIVATE_CONTENT_REVISION',
        'NODE_ENV',
        'BLOG_CONTENT_INCLUDE_REMOTE_INDEX',
        'BLOG_CONTENT_API_BASE_URL_PUBLIC',
        'BLOG_CONTENT_API_BASE_URL_INTERNAL',
        'BLOG_CONTENT_API_BASE_URL',
        'BLOG_CONTENT_MARKDOWN_BASE_URL_PUBLIC',
        'BLOG_CONTENT_API_TIMEOUT_MS',
        'DOCS_BETTER_STACK_SOURCE_TOKEN',
    ]
    const original = keys.map((key) => [key, process.env[key]] as const)
    t.after(() => {
        for (const [key, value] of original) {
            if (value === undefined) delete process.env[key]
            else process.env[key] = value
        }
    })
    Object.assign(process.env, { NODE_ENV: 'development' })
    process.env.DOCS_CONTENT_SOURCE = 'legacy'
    delete process.env.DOCS_PRIVATE_CONTENT_REVISION
    process.env.BLOG_CONTENT_INCLUDE_REMOTE_INDEX = 'true'
    process.env.BLOG_CONTENT_API_BASE_URL_PUBLIC =
        'https://content.example.test'
    delete process.env.BLOG_CONTENT_API_BASE_URL_INTERNAL
    delete process.env.BLOG_CONTENT_API_BASE_URL
    delete process.env.BLOG_CONTENT_MARKDOWN_BASE_URL_PUBLIC
    delete process.env.DOCS_BETTER_STACK_SOURCE_TOKEN
    process.env.BLOG_CONTENT_API_TIMEOUT_MS = '100'
    const warn = t.mock.method(console, 'warn', () => {})
    t.mock.method(console, 'info', () => {})

    let mode:
        | 'network'
        | 'index-unavailable'
        | 'body-error'
        | 'empty'
        | 'markup-empty'
        | 'stalled'
        | 'bad-json'
        | 'oversized-body'
        | 'oversized-headers'
        | 'oversized-compressed'
        | 'long-body'
        | 'success'
        | 'missing' = 'network'
    let requests: string[] = []
    const fetch: typeof globalThis.fetch = async (input) => {
        const url = new URL((input as Request).url)
        requests.push(url.pathname)
        if (mode === 'network') throw new TypeError('fetch failed')
        if (url.pathname === '/api/posts') {
            if (mode === 'index-unavailable')
                return new Response('Unavailable', { status: 502 })
            if (mode === 'bad-json') return new Response('invalid json')
            return Response.json({
                results:
                    mode === 'missing'
                        ? []
                        : [
                              {
                                  title: 'Remote runtime',
                                  slug: 'javascript-event-loop-runtime',
                                  markdownPath:
                                      'web/javascript-event-loop-runtime',
                                  status: 'published',
                                  date: '2026-10-17',
                              },
                              {
                                  title: 'Remote only',
                                  slug: 'remote-only',
                                  markdownPath: 'web/remote-only',
                                  status: 'published',
                                  date: '2026-10-17',
                              },
                          ],
            })
        }
        if (mode === 'body-error')
            return new Response('Unavailable', { status: 503 })
        if (mode === 'stalled')
            return new Response(new ReadableStream({ start() {} }))
        if (mode.startsWith('oversized-')) {
            const headers: Record<string, string> = {
                'Content-Type': 'text/html',
            }
            if (mode === 'oversized-headers') {
                headers['Content-Length'] = String(CONTENT_HTML_MAX_BYTES + 1)
            }
            if (mode === 'oversized-compressed') {
                // Fetch exposes decompressed chunks while these headers may remain encoded.
                headers['Content-Encoding'] = 'gzip'
                headers['Content-Length'] = '100'
            }
            return new Response(
                '<article>' + 'x'.repeat(CONTENT_HTML_MAX_BYTES) + '</article>',
                { headers }
            )
        }
        if (mode === 'long-body')
            return new Response(
                '<article><h2>Long detail</h2><pre><code class="language-tsx">' +
                    'const value = &lt;T&gt;();\n'.repeat(2048) +
                    'CODE_TAIL' +
                    '</code></pre><table><tbody>' +
                    Array.from(
                        { length: 1000 },
                        (_, i) =>
                            `<tr><td>한글 ${i}</td><td>VALUE_${i}</td></tr>`
                    ).join('') +
                    '</tbody></table></article>',
                { headers: { 'Content-Type': 'text/html' } }
            )
        return new Response(
            mode === 'empty'
                ? '  '
                : mode === 'markup-empty'
                  ? '<article></article>'
                  : '<article><h2>Remote body</h2><p>Working</p></article>',
            { headers: { 'Content-Type': 'text/html' } }
        )
    }
    const require = createRequire(import.meta.url)
    const bundled = await build({
        stdin: {
            contents: `export { getDocsData, getDocByRoutePath } from './lib/get-document'; export { getSearchData, getSearchDataWithAvailability } from './lib/get-search-data'`,
            resolveDir: fileURLToPath(new URL('..', import.meta.url)),
            loader: 'ts',
        },
        absWorkingDir: fileURLToPath(new URL('..', import.meta.url)),
        bundle: true,
        platform: 'node',
        format: 'cjs',
        packages: 'external',
        write: false,
    })
    const bundledModule = {
        exports: {} as {
            getDocsData(): Promise<Partial<Metadata>[]>
            getDocByRoutePath(path: string): Promise<Partial<Metadata> | null>
            getSearchData(query: string): Promise<{ contentSource: string }[]>
            getSearchDataWithAvailability: typeof import('./get-search-data').getSearchDataWithAvailability
        },
    }
    new Function('require', 'module', 'exports', bundled.outputFiles[0]!.text)(
        (id: string) =>
            id === 'server-only'
                ? {}
                : id === 'ky'
                  ? {
                        get: (url: string, options: object) =>
                            ky.get(url, { ...options, fetch }),
                    }
                  : require(id),
        bundledModule,
        bundledModule.exports
    )
    const api = bundledModule.exports
    await t.test(
        'a failed index retains local matches and never presents an incomplete search as healthy',
        async () => {
            mode = 'index-unavailable'
            requests = []
            const partial = await api.getSearchDataWithAvailability('react')
            assert.equal(partial.remoteUnavailable, true)
            assert.ok(partial.docs.length > 0)
            assert.ok(
                partial.docs.every((doc) => doc.contentSource === 'local')
            )
            const miss = await api.getSearchDataWithAvailability(
                'nomatchzz928',
                { suggestOnMiss: true }
            )
            assert.deepEqual(miss, { docs: [], remoteUnavailable: true })
            assert.deepEqual(requests, ['/api/posts', '/api/posts'])
        }
    )
    await t.test(
        'a healthy empty response and intentional local-only mode do not report an outage',
        async () => {
            mode = 'missing'
            requests = []
            const healthy =
                await api.getSearchDataWithAvailability('nomatchzz928')
            assert.deepEqual(healthy, { docs: [], remoteUnavailable: false })
            mode = 'index-unavailable'
            const disabled = await api.getSearchDataWithAvailability(
                'nomatchzz928',
                { includeRemote: false }
            )
            assert.deepEqual(disabled, { docs: [], remoteUnavailable: false })
            assert.deepEqual(requests, ['/api/posts'])
        }
    )
    await t.test(
        'connection failure keeps both local list and local search usable, without retries',
        async () => {
            mode = 'network'
            requests = []
            assert.ok((await api.getDocsData()).length > 0)
            assert.ok((await api.getSearchData('react')).length > 0)
            assert.equal(requests.length, 2)
        }
    )
    for (const failure of [
        'body-error',
        'empty',
        'markup-empty',
        'stalled',
        'bad-json',
        'oversized-body',
        'oversized-headers',
        'oversized-compressed',
    ] as const) {
        await t.test(
            `${failure}: local detail replaces unusable remote body`,
            async () => {
                mode = failure
                requests = []
                const doc = await api.getDocByRoutePath(
                    'web/javascript-event-loop-runtime'
                )
                assert.ok(doc)
                assert.ok(doc.content?.trim())
                assert.equal(doc.contentSource, 'local')
                if (failure.startsWith('oversized-')) {
                    assert.deepEqual(requests, [
                        '/api/posts',
                        '/posts/web/javascript-event-loop-runtime',
                    ])
                }
            }
        )
    }
    await t.test(
        'an oversized detail does not prevent loading its list and search metadata',
        async () => {
            mode = 'oversized-body'
            requests = []
            const docs = await api.getDocsData()
            assert.ok(docs.some((doc) => doc.slug === 'remote-only'))
            const results = await api.getSearchData('Remote')
            assert.equal(
                results.filter((doc) => doc.contentSource === 'remote').length,
                2
            )
            assert.deepEqual(requests, ['/api/posts', '/api/posts'])
        }
    )
    await t.test(
        'over-budget remote-only detail is an error, not null or a false 404',
        async () => {
            for (const failure of [
                'oversized-body',
                'oversized-headers',
                'oversized-compressed',
            ] as const) {
                mode = failure
                requests = []
                await assert.rejects(api.getDocByRoutePath('web/remote-only'), {
                    kind: 'too-large',
                })
                assert.deepEqual(requests, [
                    '/api/posts',
                    '/posts/web/remote-only',
                ])
            }
            const sizeErrors = warn.mock.calls.filter(
                (call) =>
                    call.arguments[0] ===
                        '[docs] Failed to fetch markdown body:' &&
                    (call.arguments[2] as { kind?: string })?.kind ===
                        'too-large'
            )
            assert.ok(sizeErrors.length >= 3)
            for (const call of sizeErrors) {
                assert.doesNotMatch(
                    inspect(call.arguments[2], { depth: 10 }),
                    /Authorization|Bearer|test-only/i
                )
            }
        }
    )
    await t.test(
        'known remote body failure without a local copy is an error, not a fake 404',
        async () => {
            mode = 'body-error'
            await assert.rejects(api.getDocByRoutePath('web/remote-only'))
        }
    )
    await t.test('a genuinely absent route still returns null', async () => {
        mode = 'missing'
        assert.equal(await api.getDocByRoutePath('web/not-listed'), null)
    })
    await t.test('healthy remote detail remains preferred', async () => {
        mode = 'success'
        const doc = await api.getDocByRoutePath(
            'web/javascript-event-loop-runtime'
        )
        assert.equal(doc?.contentSource, 'remote')
        assert.match(doc.content!, /Remote body/)
    })
    await t.test(
        'long code and a thousand table rows below the cap keep their ending',
        async () => {
            mode = 'long-body'
            requests = []
            const doc = await api.getDocByRoutePath('web/remote-only')
            assert.equal(doc?.contentSource, 'remote')
            assert.match(doc.content!, /CODE_TAIL/)
            assert.match(doc.content!, /VALUE_999/)
            assert.deepEqual(requests, ['/api/posts', '/posts/web/remote-only'])
        }
    )
})
