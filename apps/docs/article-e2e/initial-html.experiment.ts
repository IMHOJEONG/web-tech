import { expect, test } from '@playwright/test'
import sanitizeHtml from 'sanitize-html'
import { articles } from './article-fixtures'

const warmups = 5
const samples = 60
// Keep the original probe's paragraph markers, never a repeated TOC heading.
const targets = [
    {
        path: '/docs/web/javascript-event-loop-runtime',
        marker: '호출 스택(call stack): 현재 실행 중인 함수 호출',
        end: 'MDN: queueMicrotask',
    },
    {
        path: '/docs/category/fe/react/server-client-component-boundary',
        marker: '서버 컴포넌트와 클라이언트 컴포넌트는 실행 위치가 다르다.',
        end: '직렬화 가능한 props',
    },
    {
        path: '/docs/web/article-e2e-remote',
        marker: 'This paragraph came from the authenticated body endpoint.',
        end: 'The remote article has finished rendering.',
    },
]

function articleHtml(html: string) {
    return sanitizeHtml(html, {
        allowedTags: ['article'],
        allowedAttributes: {},
    })
}

type Target = (typeof targets)[number]
type Arrival = { at: number; offset: number }

async function measure(target: Target) {
    const { path } = target
    const start = performance.now()
    const response = await fetch('http://127.0.0.1:3111/ko' + path, {
        headers: { 'accept-encoding': 'identity' },
        redirect: 'error',
        signal: AbortSignal.timeout(12_000),
    })
    if (response.status !== 200 || !response.body) {
        throw new Error(
            `${path}: HTTP ${response.status} or missing response stream`
        )
    }

    const decoder = new TextDecoder()
    const chunks: Arrival[] = []
    let html = ''
    for await (const chunk of response.body) {
        const at = performance.now() - start
        html += decoder.decode(chunk, { stream: true })
        chunks.push({ at, offset: html.length })
    }
    const total = performance.now() - start
    html += decoder.decode()
    return { ...inspectHtml(target, html, chunks), total }
}

function inspectHtml(
    { path, marker, end }: Target,
    html: string,
    chunks: Arrival[]
) {
    // Parse after receipt: a marker inside a hydration script is not body text.
    const first = chunks[0]?.at
    const raw = articleHtml(html)
    const article = raw.match(/<article>([\s\S]*?)<\/article>/)?.[1]
    const body = chunks.find(({ offset }) => {
        const prefix = html.slice(0, offset)
        return prefix.includes(marker) && articleHtml(prefix).includes(marker)
    })?.at
    if (
        first === undefined ||
        body === undefined ||
        article === undefined ||
        !raw.includes(marker) ||
        !raw.includes(end)
    ) {
        throw new Error(`${path}: incomplete synthetic article response`)
    }
    return {
        first,
        body,
        inside: article.includes(marker) && article.includes(end),
        shell: html.includes('data-testid="article-pending"'),
    }
}

function quantiles(values: number[]) {
    const sorted = [...values].sort((a, b) => a - b)
    const rank = (p: number) =>
        Number(sorted[Math.ceil(p * sorted.length) - 1]!.toFixed(2))
    return { median: rank(0.5), p95: rank(0.95) }
}

test('distinguish script text, late fragments and the first article', () => {
    const target = { path: '/test', marker: 'real body', end: 'last' }
    const first = '<article>pending</article><script>"real body"</script>'
    const html = first + '<div hidden>real body last</div>'
    const arrivals = [
        { at: 1, offset: first.length },
        { at: 2, offset: html.length },
    ]
    expect(inspectHtml(target, html, arrivals)).toMatchObject({
        first: 1,
        body: 2,
        inside: false,
    })
    expect(() => inspectHtml(target, first + 'last', arrivals)).toThrow(
        /incomplete/
    )
    const complete = '<article>real body last</article>'
    expect(
        inspectHtml(target, complete, [{ at: 1, offset: complete.length }])
            .inside
    ).toBe(true)
    expect(quantiles(Array.from({ length: 60 }, (_, i) => 60 - i))).toEqual({
        median: 30,
        p95: 57,
    })
})

test('measure initial article HTML with sequential Node fetch requests', async () => {
    const groups = targets.map((target) => {
        const example = articles.find((article) => article.path === target.path)
        expect(example?.paragraph).toContain(target.marker)
        expect(example?.ending).toContain(target.end)
        return { target, rows: [] as Awaited<ReturnType<typeof measure>>[] }
    })
    for (let round = -warmups; round < samples; round++) {
        for (const { target, rows } of groups) {
            const sample = await measure(target)
            if (round >= 0) rows.push(sample)
        }
    }
    for (const { target, rows } of groups) {
        console.log(
            JSON.stringify({
                path: target.path,
                n: rows.length,
                firstMs: quantiles(rows.map((row) => row.first)),
                bodyMs: quantiles(rows.map((row) => row.body)),
                totalMs: quantiles(rows.map((row) => row.total)),
                inside: rows.filter((row) => row.inside).length,
                shell: rows.filter((row) => row.shell).length,
            })
        )
    }
})
