import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { writeSyntheticCorpus } from '../../../scripts/prepare-ci-docs-content.mts'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { build } from 'esbuild'
import { VFile } from 'vfile'
import { matter } from 'vfile-matter'
import type { MetadataRoute } from 'next'

test('sitemap uses the public content pipeline', async (t) => {
    const originalCwd = process.cwd()
    const contentRoot = mkdtempSync(
        path.join(os.tmpdir(), 'sitemap-synthetic-')
    )
    writeSyntheticCorpus(contentRoot)
    process.chdir(contentRoot)
    t.after(() => {
        process.chdir(originalCwd)
        rmSync(contentRoot, { recursive: true, force: true })
    })
    // Bundle aliases for Node; mock only HTTP and the server-only marker so
    // normalization, publication filtering and local MDX loading stay real.
    const result = await build({
        stdin: {
            contents: `
                export { default, revalidate } from './app/sitemap'
                export { default as robots } from './app/robots'
                export { GET as directory } from './app/llms.txt/route'
            `,
            resolveDir: fileURLToPath(new URL('..', import.meta.url)),
        },
        absWorkingDir: fileURLToPath(new URL('..', import.meta.url)),
        bundle: true,
        platform: 'node',
        format: 'cjs',
        packages: 'external',
        write: false,
    })
    const require = createRequire(import.meta.url)
    let payload: unknown = []
    let failure = false
    let requests = 0
    const compiledModule = {
        exports: {} as {
            default: () => Promise<MetadataRoute.Sitemap>
            robots: () => MetadataRoute.Robots
            directory: () => Promise<Response>
            revalidate: number
        },
    }
    const mockRequire = (id: string) => {
        if (id === 'server-only') return {}
        if (id === 'ky')
            return {
                get: async () => {
                    requests++
                    if (failure) throw new Error('Upstream unavailable')
                    return Response.json(payload)
                },
            }
        return require(id)
    }
    new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(
        mockRequire,
        compiledModule,
        compiledModule.exports
    )
    const sitemap = compiledModule.exports.default
    const { directory, robots } = compiledModule.exports
    const environmentKeys = [
        'DOCS_CONTENT_SOURCE',
        'DOCS_PRIVATE_CONTENT_REVISION',
        'DOCS_SITE_URL',
        'BLOG_CONTENT_INCLUDE_REMOTE_INDEX',
        'BLOG_CONTENT_API_BASE_URL_PUBLIC',
        'BLOG_CONTENT_API_BASE_URL_INTERNAL',
        'BLOG_CONTENT_API_BASE_URL',
    ] as const
    const originalEnvironment = Object.fromEntries(
        environmentKeys.map((key) => [key, process.env[key]])
    )
    t.after(() => {
        for (const key of environmentKeys) {
            const value = originalEnvironment[key]
            if (value === undefined) delete process.env[key]
            else process.env[key] = value
        }
    })
    t.mock.method(console, 'info', () => {})
    t.mock.method(console, 'warn', () => {})
    process.env.DOCS_SITE_URL = 'https://docs.example.com'
    process.env.DOCS_CONTENT_SOURCE = 'legacy'
    delete process.env.DOCS_PRIVATE_CONTENT_REVISION
    process.env.BLOG_CONTENT_API_BASE_URL_PUBLIC = 'https://content.example.com'
    delete process.env.BLOG_CONTENT_API_BASE_URL_INTERNAL
    delete process.env.BLOG_CONTENT_API_BASE_URL
    delete process.env.BLOG_CONTENT_INCLUDE_REMOTE_INDEX

    await t.test(
        'allows rendering assets without opening internal routes',
        () => {
            assert.deepEqual(robots().rules, [
                {
                    userAgent: '*',
                    allow: ['/', '/_next/static/', '/_next/image?'],
                    disallow: ['/api/', '/_next/', '/open/'],
                },
            ])
        }
    )

    await t.test(
        'only populated local topic pages advertise reciprocal translations',
        async () => {
            payload = [
                {
                    title: 'Remote networking',
                    summary: 'Remote result only',
                    slug: 'networking',
                    markdownPath: 'web/networking',
                    fileName: 'category/computer-science/network/networking',
                    status: 'published',
                },
            ]
            const entries = await sitemap()
            assert.ok(
                entries.some(({ url }) => url.endsWith('/docs/web/networking'))
            )
            const topics = entries.filter(({ url }) =>
                /^\/(ko|en)\/category\//.test(new URL(url).pathname)
            )
            assert.equal(topics.length, 8)
            for (const topic of [
                'fe/react',
                'fe/browser',
                'be/node-js',
                'computer-science/os',
            ]) {
                const languages = {
                    ko: 'https://docs.example.com/ko/category/' + topic,
                    en: 'https://docs.example.com/en/category/' + topic,
                }
                for (const url of Object.values(languages)) {
                    assert.deepEqual(
                        topics.find((entry) => entry.url === url)?.alternates
                            ?.languages,
                        languages
                    )
                }
            }
        }
    )

    await t.test(
        'lists originals once and keeps locale alternates on translated navigation',
        async () => {
            payload = [
                {
                    title: 'Remote only',
                    summary: 'Visible summary',
                    searchText: 'Not directory content',
                    slug: 'remote-only',
                    markdownPath: 'web/remote-only',
                    date: '2026-09-01',
                    updatedAt: '2026-09-18',
                    status: 'published',
                },
                {
                    title: 'Draft',
                    slug: 'draft-only',
                    markdownPath: 'web/draft-only',
                    status: 'draft',
                },
                {
                    title: 'Archived',
                    slug: 'archived-only',
                    markdownPath: 'web/archived-only',
                    status: 'archived',
                },
            ]
            const entries = await sitemap()
            const response = await directory()
            assert.equal(response.status, 200)
            assert.equal(
                response.headers.get('content-type'),
                'text/plain; charset=utf-8'
            )
            const text = await response.text()
            assert.ok(
                text.includes(
                    '[Remote only](https://docs.example.com/ko/docs/web/remote-only): Visible summary'
                )
            )
            assert.doesNotMatch(
                text,
                /draft-only|archived-only|Not directory content|content\.example/
            )
            const article = entries.find((entry) =>
                entry.url.endsWith('/ko/docs/web/remote-only')
            )
            assert.ok(article)
            assert.equal(
                (article.lastModified as Date).toISOString(),
                '2026-09-18T00:00:00.000Z'
            )
            for (const entry of entries) {
                if (new URL(entry.url).pathname.includes('/docs/')) {
                    assert.match(
                        entry.url,
                        /^https:\/\/docs\.example\.com\/ko\/docs\//
                    )
                    assert.equal(entry.alternates, undefined)
                }
            }
            for (const locale of ['ko', 'en']) {
                const index = entries.find((entry) =>
                    entry.url.endsWith('/' + locale + '/docs')
                )
                assert.deepEqual(index?.alternates?.languages, {
                    ko: 'https://docs.example.com/ko/docs',
                    en: 'https://docs.example.com/en/docs',
                })
            }
            assert.ok(
                !entries.some((entry) =>
                    /draft-only|archived-only/.test(entry.url)
                )
            )
            const local = entries.find((entry) =>
                entry.url.endsWith('/ko/docs/html-in-canvas-paint-record')
            )
            assert.ok(local)
            const source = new VFile(
                readFileSync(
                    path.join(contentRoot, 'data/canvas/readme.md'),
                    'utf8'
                )
            )
            matter(source)
            const localMetadata = source.data.matter as {
                updatedAt?: string
                date: string
            }
            assert.equal(
                (local.lastModified as Date).toISOString(),
                new Date(
                    localMetadata.updatedAt ?? localMetadata.date
                ).toISOString()
            )
        }
    )

    await t.test(
        'deduplicates local and remote routes using remote metadata',
        async () => {
            payload = [
                {
                    title: 'Runtime update',
                    slug: 'javascript-event-loop-runtime',
                    markdownPath: 'web/javascript-event-loop-runtime',
                    date: '2026-09-17',
                    status: 'published',
                },
            ]
            const entries = await sitemap()
            const articles = entries.filter((entry) =>
                entry.url.endsWith('/docs/web/javascript-event-loop-runtime')
            )
            assert.equal(articles.length, 1)
            assert.equal(
                articles[0]?.url,
                'https://docs.example.com/ko/docs/web/javascript-event-loop-runtime'
            )
            const directoryText = await (await directory()).text()
            assert.equal(
                directoryText.split('/docs/web/javascript-event-loop-runtime)')
                    .length,
                2
            )
            assert.ok(directoryText.includes('[Runtime update]'))
            assert.equal(
                new Set(entries.map((entry) => entry.url)).size,
                entries.length
            )
            assert.ok(
                articles.every(
                    (entry) =>
                        (entry.lastModified as Date).toISOString() ===
                        '2026-09-17T00:00:00.000Z'
                )
            )
        }
    )

    await t.test(
        'keeps local and static URLs available on upstream failure',
        async () => {
            failure = true
            const directoryText = await (await directory()).text()
            assert.ok(
                directoryText.includes(
                    '/ko/docs/web/javascript-event-loop-runtime'
                )
            )
            assert.ok(!directoryText.includes('remote-only'))
            const entries = await sitemap()
            assert.ok(
                entries.some(
                    (entry) => entry.url === 'https://docs.example.com/ko'
                )
            )
            assert.ok(entries.some((entry) => entry.url.includes('/docs/')))
            assert.ok(
                !entries.some((entry) => entry.url.endsWith('/remote-only'))
            )
            assert.equal(compiledModule.exports.revalidate, 300)
            failure = false
        }
    )

    await t.test(
        'does not call the upstream when remote indexing is disabled',
        async () => {
            process.env.BLOG_CONTENT_INCLUDE_REMOTE_INDEX = 'false'
            const before = requests
            await directory()
            assert.ok(
                (await sitemap()).some((entry) => entry.url.includes('/docs/'))
            )
            assert.equal(requests, before)
        }
    )

    await t.test('works without a configured remote API', async () => {
        delete process.env.BLOG_CONTENT_INCLUDE_REMOTE_INDEX
        delete process.env.BLOG_CONTENT_API_BASE_URL_PUBLIC
        const before = requests
        assert.ok(
            (await sitemap()).some((entry) => entry.url.includes('/docs/'))
        )
        assert.equal(requests, before)
    })

    await t.test(
        'synthetic preview exposes no discovery surface or upstream requests',
        async () => {
            process.env.DOCS_CONTENT_SOURCE = 'synthetic-preview'
            process.env.BLOG_CONTENT_API_BASE_URL_PUBLIC =
                'https://content.example.com'
            const before = requests
            assert.deepEqual(robots().rules, { userAgent: '*', disallow: '/' })
            assert.deepEqual(await sitemap(), [])
            const response = await directory()
            assert.equal(response.status, 404)
            assert.equal(response.headers.get('x-robots-tag'), 'noindex')
            assert.equal(await response.text(), '')
            assert.equal(requests, before)
        }
    )
})
