import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { type TestContext } from 'node:test'
import { prepareSyntheticPreview } from '../scripts/prepare-synthetic-preview.ts'
import { getSyntheticPreviewRoot } from './local-content-paths.ts'

const preview = {
    VERCEL: '1',
    VERCEL_ENV: 'preview',
    VERCEL_TARGET_ENV: 'preview',
}

function testDirectory(t: TestContext) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'synthetic-preview-'))
    t.after(() => fs.rmSync(root, { recursive: true, force: true }))
    return root
}

test('default Preview generates a separate text-only corpus without touching existing content', (t) => {
    const root = testDirectory(t)
    const publicDir = path.join(root, 'public')
    fs.mkdirSync(publicDir)
    fs.writeFileSync(path.join(publicDir, 'existing.txt'), 'keep')
    const env: Record<string, string | undefined> = { ...preview }

    assert.equal(prepareSyntheticPreview(root, env), true)
    assert.equal(env.DOCS_CONTENT_SOURCE, 'synthetic-preview')
    const generated = getSyntheticPreviewRoot(root)
    for (const dir of ['data', 'category']) {
        assert.ok(fs.readdirSync(path.join(generated, dir)).length > 0)
    }
    assert.equal(fs.existsSync(path.join(generated, 'public')), false)
    assert.equal(
        fs.readFileSync(path.join(publicDir, 'existing.txt'), 'utf8'),
        'keep'
    )
    assert.throws(() => prepareSyntheticPreview(root, env), { code: 'EEXIST' })
})

test('local, Production, custom, key-enabled and explicit sources retain their normal mode', (t) => {
    const root = testDirectory(t)
    for (const env of [
        {},
        {
            ...preview,
            VERCEL_ENV: 'production',
            VERCEL_TARGET_ENV: 'production',
        },
        { ...preview, VERCEL_TARGET_ENV: 'staging' },
        { ...preview, DOCS_PRIVATE_CONTENT_SSH_KEY: 'fixture-only' },
        { ...preview, DOCS_CONTENT_SOURCE: 'private-git' },
        { ...preview, DOCS_CONTENT_SOURCE: 'legacy' },
    ]) {
        assert.equal(prepareSyntheticPreview(root, env), false)
    }
    assert.deepEqual(fs.readdirSync(root), [])
})

test('explicit synthetic mode refuses non-Preview and private-key environments', (t) => {
    const root = testDirectory(t)
    for (const env of [
        { ...preview, VERCEL_ENV: 'production' },
        { ...preview, VERCEL_TARGET_ENV: 'staging' },
        { ...preview, VERCEL: undefined },
        { ...preview, DOCS_PRIVATE_CONTENT_SSH_KEY: 'fixture-only' },
    ]) {
        assert.throws(
            () =>
                prepareSyntheticPreview(root, {
                    ...env,
                    DOCS_CONTENT_SOURCE: 'synthetic-preview',
                }),
            /requires a Preview without a private content key/
        )
    }
    assert.deepEqual(fs.readdirSync(root), [])
})
