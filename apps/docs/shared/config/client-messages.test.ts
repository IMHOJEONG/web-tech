import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clientMessages } from '../message/client-messages.ts'
import ko from '../message/ko.json' with { type: 'json' }
import en from '../message/en.json' with { type: 'json' }

for (const [locale, messages] of Object.entries({ ko, en })) {
    test(`${locale}: keep interactive translations without serializing server copy`, () => {
        const original = structuredClone(messages)
        const client = clientMessages(messages)
        const serverOnly = [
            'channelHub',
            'footer',
            'metadata',
            'rootLanding',
            'staticPages',
        ]
        for (const name of serverOnly) {
            assert.ok(Object.hasOwn(original, name))
            assert.ok(!Object.hasOwn(client, name))
        }
        for (const [name, value] of Object.entries(original)) {
            if (serverOnly.includes(name) || name === 'articleDetail') continue
            assert.deepEqual(client[name], value, name)
        }
        assert.deepEqual(client.articleDetail, {
            readingMode: original.articleDetail.readingMode,
        })
        assert.deepEqual(messages, original)
        assert.ok(
            Buffer.byteLength(JSON.stringify(client)) <
                Buffer.byteLength(JSON.stringify(original))
        )
    })
}
