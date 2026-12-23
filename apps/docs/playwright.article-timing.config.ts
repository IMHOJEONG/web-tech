import { readFileSync } from 'node:fs'
import { defineConfig } from '@playwright/test'
import articleConfig from './playwright.article.config'

const servers = articleConfig.webServer
if (!Array.isArray(servers) || servers.length !== 2) {
    throw new Error('Expected the article fixture and Next.js servers')
}

if (
    process.env.DOCS_CONTENT_SOURCE !== 'legacy' ||
    !readFileSync('data/v8/javascript-event-loop-runtime.mdx', 'utf8').includes(
        'authorName: Synthetic CI'
    )
) {
    throw new Error(
        'Prepare the isolated synthetic docs corpus before measuring'
    )
}

// B2 restarts both processes with the unchanged B1 build. Never reuse a live server.
const start =
    'node ./node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3111'
const reuseBuild = process.env.DOCS_TIMING_REUSE_BUILD === '1'

export default defineConfig({
    testDir: './article-e2e',
    testMatch: '**/initial-html.experiment.ts',
    workers: 1,
    retries: 0,
    timeout: 120_000,
    reporter: 'list',
    outputDir: 'test-results/article-timing',
    webServer: [
        servers[0]!,
        {
            ...servers[1]!,
            command: reuseBuild ? start : 'pnpm build && ' + start,
        },
    ],
})
