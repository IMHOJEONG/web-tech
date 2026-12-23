import assert from 'node:assert/strict'
import test from 'node:test'
import { assessMeasurement } from '../scripts/article-load-health.ts'

const stable = { status: 200, errors: [], health: { issues: [] }, cls: 0 }
const network = {
    koreanFontRequests: 0,
    koreanFontResponses: [],
    koreanFontFinished: 0,
    httpWarnings: [],
    failures: [],
}

test('only a complete visit can report zero CLS', () => {
    assert.deepEqual(assessMeasurement(stable, network), {
        health: { ...stable.health, ...network },
        valid: true,
        issues: [],
        cls: 0,
    })
    assert.equal(assessMeasurement({ ...stable, cls: 0.23 }, network).cls, 0.23)
    for (const failure of [
        { status: 404 },
        { health: undefined },
        { error: 'timeout' },
        { errors: ['load-timeout'] },
        { errors: ['page-error'] },
        { cls: null },
        { cls: Number.NaN },
        { health: { issues: ['korean-font-error'] } },
        { health: { issues: ['toc-inactive'] } },
    ]) {
        const result = assessMeasurement({ ...stable, ...failure }, network)
        assert.equal(result.valid, false)
        assert.equal(result.cls, null)
        assert.ok(result.issues.length)
    }
})

test('incidental HTTP warnings survive final sampling without masking required failures', () => {
    const late = { ...network, httpWarnings: ['fetch:http-503'] }
    const measured = assessMeasurement({ ...stable, cls: 0.015 }, late)
    assert.equal(measured.valid, true)
    assert.equal(measured.cls, 0.015)
    assert.deepEqual(measured.health.httpWarnings, late.httpWarnings)
    for (const resource of ['app-script', 'korean-font', 'stylesheet']) {
        const result = assessMeasurement(stable, {
            ...late,
            failures: [{ resource, reason: 'http-503' }],
        })
        assert.equal(result.valid, false)
        assert.equal(result.cls, null)
        assert.deepEqual(result.issues, ['resource-failure'])
    }
})

test('final network evidence survives missing DOM and does not duplicate failures', () => {
    const late = {
        ...network,
        koreanFontRequests: 1,
        failures: [{ resource: 'korean-font', reason: 'net::ERR_FAILED' }],
    }
    for (const health of [
        undefined,
        stable.health,
        { issues: ['resource-failure'] },
    ]) {
        const result = assessMeasurement({ ...stable, health, cls: 0.23 }, late)
        assert.equal(result.valid, false)
        assert.equal(result.cls, null)
        assert.deepEqual(result.health.failures, late.failures)
        assert.deepEqual(
            result.issues,
            health
                ? ['resource-failure']
                : ['missing-observation', 'resource-failure']
        )
    }
})
