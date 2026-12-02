import assert from 'node:assert/strict'
import test from 'node:test'
import { copyCodeToClipboard, scheduleCodeCopyReset } from './code-copy.ts'

test('blank code is ignored without accessing the clipboard', async () => {
    const result = await copyCodeToClipboard(' \t\n', async () => {
        assert.fail('blank code reached the clipboard')
    })
    assert.equal(result, null)
})

test('copy writes the original code including surrounding whitespace', async () => {
    const source = '\n  const value = "코드";\n'
    const writes: string[] = []
    const result = await copyCodeToClipboard(source, async (text) => {
        writes.push(text)
    })
    assert.deepEqual(writes, [source])
    assert.equal(result, 'copied')
})

test('copy reports rejected writes and synchronous clipboard errors', async () => {
    assert.equal(
        await copyCodeToClipboard('sample', async () => {
            throw new Error('Clipboard rejected')
        }),
        'error'
    )
    assert.equal(
        await copyCodeToClipboard('sample', () => {
            throw new TypeError('Clipboard unavailable')
        }),
        'error'
    )
})

test('reset runs once after 1600 ms and can be cancelled', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const reset = t.mock.fn()
    const cancel = scheduleCodeCopyReset(reset)
    scheduleCodeCopyReset(reset)
    cancel()

    t.mock.timers.tick(1599)
    assert.equal(reset.mock.callCount(), 0)
    t.mock.timers.tick(1)
    assert.equal(reset.mock.callCount(), 1)
    t.mock.timers.tick(1600)
    assert.equal(reset.mock.callCount(), 1)
})
