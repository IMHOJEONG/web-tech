import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildArticleDirectory } from './article-directory.ts'

test('directory keeps links on the blog and article metadata on a single line', () => {
    const href = '/docs/web/브라우저'
    const text = buildArticleDirectory(
        [
            {
                href,
                title: 'A](https://invalid.test)\n# heading',
                summary: 'line 1\r\n- [link](bad)',
            },
            { href, title: 'duplicate' },
            ...[
                '//invalid.test',
                '/docs/../preview',
                '/docs/%2e%2e/api',
                '/docs//bad',
                '/docs/x?draft',
                '/docs/x#hash',
                '/docs/x)',
            ].map((path) => ({ href: path, title: 'invalid path' })),
        ],
        new URL('https://docs.example.com')
    )
    const lines = text.split('## Articles\n\n')[1]!.trim().split('\n')
    assert.deepEqual(lines, [
        `- [A\\](https://invalid.test) # heading](https://docs.example.com/ko/docs/web/${encodeURIComponent('브라우저')}): line 1 - \\[link\\](bad)`,
    ])
})
