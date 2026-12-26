import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
    deploymentState,
    waitForDeployment,
} from '../scripts/production-deployment.ts'
import { step, validateArticleUrl } from '../scripts/production-smoke.ts'

const sha = 'a'.repeat(40)
const creator = { login: 'vercel[bot]' }
const environment = 'Production – web-tech'
const deployment = { id: 7, sha, creator, environment }
const success = { creator, environment, state: 'success' }

test('only duplicate checks of the same SHA share a cancellation group', () => {
    const workflow = readFileSync(
        new URL(
            '../../../.github/workflows/docs-production-smoke.yml',
            import.meta.url
        ),
        'utf8'
    )
    const lines = workflow.split(/\r?\n/)
    const start = lines.indexOf('concurrency:')
    assert.notEqual(start, -1)
    assert.deepEqual(
        lines.filter((line) => /^\s*concurrency:/.test(line)),
        ['concurrency:']
    )
    const settings = lines
        .slice(start + 1)
        .findIndex((line) => /^\S/.test(line))
    assert.ok(settings > 0)
    const group = lines
        .slice(start + 1, start + 1 + settings)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
    assert.deepEqual(group.sort(), [
        'cancel-in-progress: true',
        'group: docs-production-smoke-${{ github.sha }}',
    ])
})

test('only the blog production project and reviewed SHA can start a smoke run', () => {
    assert.equal(deploymentState(sha, deployment, success), 'ready')
    for (const change of [
        { sha: 'b'.repeat(40) },
        { environment: 'Production – vuln-radar' },
        { environment: 'Preview – web-tech' },
        { creator: { login: 'other' } },
    ]) {
        assert.notEqual(
            deploymentState(sha, { ...deployment, ...change }, success),
            'ready'
        )
    }
    for (const change of [
        { environment: 'Preview – web-tech' },
        { creator: { login: 'other' } },
        { state: 'inactive' },
        { state: 'failure' },
        { state: 'unexpected' },
    ]) {
        assert.equal(
            deploymentState(sha, deployment, { ...success, ...change }),
            'failed'
        )
    }
})

test('wait for the newest deployment instead of accepting a previous success', async () => {
    const calls: string[] = []
    let round = 0
    const read = async <T>(path: string) => {
        calls.push(path)
        if (path.startsWith('/deployments?')) {
            round++
            return (
                round === 1 ? [] : [deployment, { ...deployment, id: 6 }]
            ) as T
        }
        if (path === '/git/ref/heads/main') return { object: { sha } } as T
        assert.equal(path, '/deployments/7/statuses?per_page=1')
        return [round === 2 ? { ...success, state: 'pending' } : success] as T
    }
    assert.equal(
        await waitForDeployment(sha, 3, read, async () => undefined),
        7
    )
    assert.equal(calls.length, 6)
})

test('missing deployment, failed deployment and a newer main do not pass', async () => {
    await assert.rejects(
        waitForDeployment(sha, 1, async <T>() => [] as T),
        /not ready/
    )
    for (const state of ['failure', 'success']) {
        const read = async <T>(path: string) => {
            if (path.startsWith('/deployments?')) return [deployment] as T
            if (path.includes('statuses')) return [{ ...success, state }] as T
            return { object: { sha: 'b'.repeat(40) } } as T
        }
        await assert.rejects(
            waitForDeployment(sha, 1, read),
            state === 'failure' ? /Unsuccessful/ : /Superseded/
        )
    }
})

test('reject navigation outside a canonical public article', () => {
    assert.equal(
        validateArticleUrl('/ko/docs/web/example').pathname,
        '/ko/docs/web/example'
    )
    for (const path of [
        '/ko/docs/',
        '/ko/docs/../preview',
        '//example.org/ko/docs/x',
        '/ko/docs/x?preview=1',
        '/ko/docs/x#fragment',
    ]) {
        assert.throws(() => validateArticleUrl(path))
    }
})

test('diagnostic output omits underlying error details', async (t) => {
    const logger = t.mock.method(console, 'log', () => {})
    await assert.rejects(
        step('article', async () => {
            throw new Error('synthetic response')
        }),
        { message: 'article' }
    )
    const [call] = logger.mock.calls
    assert.ok(call)
    const elapsed = call.arguments[2]
    assert.deepEqual(call.arguments, ['FAIL', 'article', elapsed])
    assert.match(elapsed, /^\d+ms$/)
})
