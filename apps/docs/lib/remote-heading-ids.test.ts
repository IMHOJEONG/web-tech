import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeRemoteArticleHtml } from '../widgets/article-detail/model/normalize-remote-article-html.ts'
import { sanitizeRemoteHtml } from './remote-html-sanitizer.ts'
import { getHeadingId } from '../widgets/article-toc/model/active-heading.ts'

function checkTargets(html: string, expected: string[]) {
    const result = normalizeRemoteArticleHtml(sanitizeRemoteHtml(html))
    assert.deepEqual(
        result.toc.map(({ href }) => href),
        expected.map((id) => '#' + id)
    )
    const ids = Array.from(
        result.content.matchAll(/<h[1-4]\b[^>]*?\sid="([^"]+)"/g),
        (match) => match[1]
    )
    assert.deepEqual(ids, expected)
    assert.equal(new Set(ids).size, ids.length)
    assert.deepEqual(normalizeRemoteArticleHtml(result.content), result)
}

test('remote headings share one ID namespace per article across depths and markup', () => {
    checkTargets(
        '<h1>설치</h1><h2><em>설치</em></h2><h3>설치!</h3><h4>설치</h4>',
        ['설치', '설치-1', '설치-2', '설치-3']
    )
    checkTargets('<h2>설치</h2>', ['설치'])
})

test('remote headings reserve authored IDs and later distinct slugs before numbering duplicates', () => {
    checkTargets(
        '<h2>Setup</h2><h2>Setup</h2><h2>Setup-1</h2><div id="setup-2"></div><h5 id="setup-3">Deep</h5>',
        ['setup', 'setup-4', 'setup-1']
    )
    checkTargets('<h2>Usage</h2><h2 id="usage">Custom</h2><h2>Usage</h2>', [
        'usage-1',
        'usage',
        'usage-2',
    ])
})

test('generated IDs respect named anchors before and after headings without displacing explicit IDs', () => {
    checkTargets(
        '<a name="install-1"></a><h2>Install</h2><h2>Install</h2><a name="install-2"></a>',
        ['install', 'install-3']
    )
    checkTargets('<a name="api"></a><h2>API</h2><h2 id="api">Reference</h2>', [
        'api-1',
        'api',
    ])
})

test('authored DOM IDs retain leading and trailing nonbreaking spaces', () => {
    const html = sanitizeRemoteHtml(
        '<h2 id="&nbsp;install&nbsp;">Install</h2><h2>Install</h2>'
    )
    const result = normalizeRemoteArticleHtml(html)
    assert.deepEqual(
        result.toc.map(({ href }) => getHeadingId(href)),
        ['\u00a0install\u00a0', 'install']
    )
    assert.ok(result.content.startsWith(html.slice(0, html.indexOf('</h2>'))))
    assert.deepEqual(normalizeRemoteArticleHtml(result.content), result)
})

test('empty or repeated IDs cannot leave ambiguous remote TOC targets', () => {
    checkTargets(
        '<h2 id="api">A</h2><h2 id="api">B</h2><h2 id="api-1">C</h2>',
        ['api', 'api-2', 'api-1']
    )
    checkTargets('<h2 id="">!!!</h2><h2>???</h2><h2>Section</h2>', [
        'section-1',
        'section-2',
        'section',
    ])
})

test('remote fragment encoding preserves DOM whitespace and literal percent signs', () => {
    const result = normalizeRemoteArticleHtml(
        sanitizeRemoteHtml('<h2 id="a%20 b\tc\rd\r\ne\nf\f ">Title</h2>')
    )
    const href = result.toc[0]!.href
    assert.equal(href, '#a%2520%20b%09c%0Ad%0Ae%0Af%0C%20')
    assert.equal(getHeadingId(href), 'a%20 b\tc\nd\ne\nf\f ')
    assert.deepEqual(normalizeRemoteArticleHtml(result.content), result)
})

test('remote IDs reserve the same targets after HTML newline normalization', () => {
    const { toc } = normalizeRemoteArticleHtml(
        sanitizeRemoteHtml('<div id="a\rb"></div><h2 id="a\nb">Section</h2>')
    )
    assert.equal(toc[0]!.href, '#a%0Ab-1')
})

test('remote fragments round-trip literal percent signs and escaped attributes', () => {
    const html = `<h2 title="example id='other'" id="a&amp;b%20">Title</h2>`
    const result = normalizeRemoteArticleHtml(sanitizeRemoteHtml(html))
    assert.equal(getHeadingId(result.toc[0]!.href), 'a&b%20')
    assert.match(result.content, / id="a&amp;b%20"/)
    assert.deepEqual(normalizeRemoteArticleHtml(result.content), result)
})
