import assert from 'node:assert/strict'
import test from 'node:test'
import { assessMeasurement } from '../scripts/article-load-health.ts'

const stable = { status: 200, errors: [], health: { issues: [] }, cls: 0 }

test('only a complete visit can report zero CLS', () => {
    assert.deepEqual(assessMeasurement(stable), {
        valid: true,
        issues: [],
        cls: 0,
    })
    assert.equal(assessMeasurement({ ...stable, cls: 0.23 }).cls, 0.23)
    for (const failure of [
        { status: 404 },
        { health: undefined },
        { error: 'timeout' },
        { errors: ['load-timeout'] },
        { cls: null },
        { cls: Number.NaN },
        { health: { issues: ['korean-font-error'] } },
        { health: { issues: ['toc-inactive'] } },
    ]) {
        const result = assessMeasurement({ ...stable, ...failure })
        assert.equal(result.valid, false)
        assert.equal(result.cls, null)
        assert.ok(result.issues.length)
    }
})
