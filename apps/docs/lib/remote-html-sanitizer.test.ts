import assert from 'node:assert/strict'
import test from 'node:test'
import {
    sanitizeRemoteHtml,
    stripHtmlToCodeText,
    stripHtmlToText,
} from './remote-html-sanitizer.ts'

test('sanitizeRemoteHtml discards mixed-case script tags with attributes and whitespace', () => {
    for (const markup of [
        '<script>alert(1)</script>',
        '<SCRIPT>alert(1)</SCRIPT>',
        '<ScRiPt data-test="case">alert(1)</sCrIpT>',
        '<script\nsrc="/not-fetched.js"></script>',
        '<script\ttype="text/javascript">alert(1)</script >',
        '<script>alert(1)</script data-test="close">',
    ]) {
        assert.equal(
            sanitizeRemoteHtml(`${markup}<p>Safe content</p>`),
            '<p>Safe content</p>'
        )
    }
})

test('sanitizeRemoteHtml blocks executable markup hidden across comment boundaries', () => {
    const sanitized = sanitizeRemoteHtml(`
        <scr<!-- -->ipt>alert('comment-boundary')</script>
        <p>Safe content</p>
    `)

    assert.doesNotMatch(sanitized, /<script/i)
    assert.doesNotMatch(sanitized, /<!--/)
    assert.doesNotMatch(sanitized, /comment-boundary/)
    assert.match(sanitized, /<p>Safe content<\/p>/)
})

test('sanitizeRemoteHtml keeps the allowlist and rejects unsafe attributes and URLs', () => {
    const sanitized = sanitizeRemoteHtml(`
        <a href="javascript:alert(1)" onclick="alert(1)">Unsafe</a>
        <a href="https://heap-forge.app" target="_blank">Safe</a>
        <img src="https://assets.heap-forge.app/safe.webp" onerror="alert(1)" alt="safe">
    `)

    assert.doesNotMatch(sanitized, /javascript:/i)
    assert.doesNotMatch(sanitized, /on(?:click|error)=/i)
    assert.match(
        sanitized,
        /<a href="https:\/\/heap-forge\.app" target="_blank" rel="noopener noreferrer">Safe<\/a>/
    )
    assert.match(
        sanitized,
        /<img src="https:\/\/assets\.heap-forge\.app\/safe\.webp" alt="safe" \/>/
    )
})

test('sanitizeRemoteHtml emits one safe rel attribute for blank-target links', () => {
    const sanitized = sanitizeRemoteHtml(
        '<a href="https://heap-forge.app" target="_blank" rel="opener" rel="external">Safe</a>'
    )

    assert.equal(sanitized.match(/\brel=/g)?.length, 1)
    assert.match(sanitized, /rel="noopener noreferrer"/)
    assert.doesNotMatch(sanitized, /\bopener\b/)
})

test('remote markup cannot supply reading controls or offline boundaries', () => {
    const sanitized = sanitizeRemoteHtml(
        '<article DATA-READING-MODE="on" data-reading-font="200" data-wrap-code data-offline-content data-offline-loading><a href="#x" data-reading-chrome data-topic="html">link</a></article>'
    )
    assert.doesNotMatch(sanitized, /data-(?:reading-|wrap-code|offline-)/)
    assert.match(sanitized, /data-topic="html"/)
    assert.match(sanitized, /href="#x"/)
})

test('sanitizeRemoteHtml rejects namespaced SVG animation and refresh metadata', () => {
    const sanitized = sanitizeRemoteHtml(
        '<svg><svg:animate attributeName="href" values="javascript:void(0)" /></svg>' +
            '<meta http-equiv="refresh" content="0;url=javascript:void(0)">' +
            '<figure><img src="https://assets.heap-forge.app/fixture.webp" alt="fixture"><figcaption>Caption</figcaption></figure>'
    )

    assert.doesNotMatch(sanitized, /javascript:|<svg|<meta/i)
    assert.match(sanitized, /<figure>/)
    assert.match(sanitized, /<figcaption>Caption<\/figcaption>/)
    assert.match(sanitized, /alt="fixture"/)
})

test('plain and code text extraction cannot reconstruct executable markup', () => {
    const craftedHtml = `<scr<!-- -->ipt>alert('text-boundary')</script><strong>Safe</strong>`

    for (const text of [
        stripHtmlToText(craftedHtml),
        stripHtmlToCodeText(craftedHtml),
    ]) {
        assert.doesNotMatch(text, /<script/i)
        assert.doesNotMatch(text, /<!--/)
        assert.match(text, /Safe/)
    }
})

test('code text extraction decodes named, decimal, hexadecimal, and double-encoded entities', () => {
    assert.equal(
        stripHtmlToCodeText(
            '&lt;main&gt;&#60;span&#62;&#x3c;strong&#x3e;&amp;#60;em&amp;#62;'
        ),
        '<main><span><strong><em>'
    )
})

test('code whitespace preservation is opt-in and retains sanitization and LF normalization', () => {
    const source = ' +context\r\n<script>bad()</script>\r\n \r\n'
    assert.equal(stripHtmlToCodeText(source), '+context')
    assert.equal(
        stripHtmlToCodeText(source, { preserveWhitespace: true }),
        ' +context\n\n \n'
    )
    assert.equal(
        stripHtmlToCodeText('&lt;strong&gt;\r\n ', {
            preserveWhitespace: true,
        }),
        '<strong>\n '
    )
})
