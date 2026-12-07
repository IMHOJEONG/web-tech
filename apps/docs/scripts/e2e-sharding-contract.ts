import { z } from 'zod'
import { isAbsolute, parse, resolve } from 'node:path'
import {
    assertComparable,
    assertShardCoverage,
    finalAttempts,
    opaqueId,
    type TimingReport,
} from './e2e-performance.ts'

const hash = z.string().regex(/^[a-f0-9]{64}$/)
export const benchmarkMemoryLimitBytes = 14 * 1024 ** 3

export function readBenchmarkMemory(
    hostMemoryBytes: number,
    constrainedMemoryBytes: number
) {
    if (
        !Number.isSafeInteger(hostMemoryBytes) ||
        hostMemoryBytes < benchmarkMemoryLimitBytes ||
        constrainedMemoryBytes !== benchmarkMemoryLimitBytes
    )
        throw new Error('Required 14GiB benchmark memory limit is not applied')
    return {
        hostMemoryBytes,
        constrainedMemoryBytes,
        effectiveMemoryBytes: Math.min(hostMemoryBytes, constrainedMemoryBytes),
    }
}

export function checkoutRevisionArguments(workspace: string) {
    const normalized = resolve(workspace)
    if (
        !isAbsolute(workspace) ||
        normalized === parse(normalized).root ||
        /[\r\n\0*]/.test(workspace)
    )
        throw new Error('Expected one explicit checkout directory')
    // Container bind mounts can have a different UID. Trust only this command,
    // never the host configuration or every repository.
    return ['-c', `safe.directory=${normalized}`, 'rev-parse', 'HEAD']
}
const duration = z.number().finite().nonnegative()
const item = z
    .object({ id: hash, file: hash, project: z.literal('chromium-desktop') })
    .strict()
const attempt = z
    .object({
        id: hash,
        retry: z.number().int().nonnegative(),
        status: z.enum([
            'passed',
            'failed',
            'timedOut',
            'skipped',
            'interrupted',
        ]),
        expectedStatus: z.enum(['passed', 'failed', 'skipped']),
        durationMs: duration,
        workerIndex: z.number().int(),
        failureKind: z
            .enum([
                'none',
                'timeout',
                'assertion',
                'network',
                'network-suspended',
                'other',
            ])
            .default('none'),
        failureLine: z.number().int().positive().max(1_000_000).optional(),
        failureMain: z
            .object({
                actualCount: z.number().int().min(0).max(1000).nullable(),
                roleCount: z.number().int().min(0).max(1000),
                domCount: z.number().int().min(0).max(1000),
                pendingCount: z.number().int().min(0).max(1000),
                bodyCount: z.number().int().min(0).max(1000),
                bodyVisible: z.boolean(),
            })
            .strict()
            .optional(),
    })
    .strict()
export const sampleIds = [
    'r1-baseline',
    'r1-shard-1',
    'r1-shard-2',
    'r2-shard-2',
    'r2-baseline',
    'r2-shard-1',
    'r3-shard-1',
    'r3-shard-2',
    'r3-baseline',
] as const
export const publicSampleSchema = z
    .object({
        version: z.literal(2),
        id: z.enum(sampleIds),
        sourceSha: z.string().regex(/^[a-f0-9]{40}$/),
        runner: hash,
        node: z.string().regex(/^v24\.\d+\.\d+$/),
        playwright: z.string().regex(/^\d+\.\d+\.\d+$/),
        cpuCount: z.number().int().positive(),
        hostMemoryBytes: z
            .number()
            .int()
            .min(benchmarkMemoryLimitBytes)
            .max(Number.MAX_SAFE_INTEGER),
        constrainedMemoryBytes: z
            .number()
            .int()
            .refine((value) => value === benchmarkMemoryLimitBytes),
        effectiveMemoryBytes: z
            .number()
            .int()
            .refine((value) => value === benchmarkMemoryLimitBytes),
        contract: z
            .object({
                workers: z.literal(2),
                retries: z.literal(2),
                timeout: z.literal(30000),
                expectTimeout: z.literal(5000),
                serverTimeout: z.literal(120000),
                fullyParallel: z.literal(true),
                trace: z.literal('on-first-retry'),
            })
            .strict(),
        full: z.array(item).max(10000),
        selected: z.array(item).max(10000),
        attempts: z.array(attempt).max(30000),
        status: z.enum(['passed', 'failed', 'timedout', 'interrupted']),
        globalErrors: z.number().int().nonnegative(),
        commandMs: duration,
        runnerMs: duration,
        eligible: z.boolean(),
    })
    .strict()
export type PublicSample = z.infer<typeof publicSampleSchema>

export function redactInventory(inventory: TimingReport['inventory']) {
    return inventory.map((entry) => ({
        id: entry.id,
        file: opaqueId(entry.file),
        project: entry.project,
    }))
}

export function timingFromSample(sample: PublicSample): TimingReport {
    return {
        version: 1,
        mode: 'run',
        workers: 2,
        shard: sample.id.endsWith('baseline')
            ? null
            : { current: sample.id.endsWith('1') ? 1 : 2, total: 2 },
        inventory: sample.selected,
        runnerDurationMs: sample.runnerMs,
        status: sample.status,
        globalErrors: sample.globalErrors,
        attempts: sample.attempts.map((entry) => ({
            ...entry,
            phases: {},
            api: {},
        })),
    }
}

export function parsePublicSample(value: unknown): PublicSample {
    const parsed = publicSampleSchema.safeParse(value)
    if (!parsed.success)
        throw new Error('Invalid public sample; payload omitted')
    return parsed.data
}

export function summarizeSamples(input: unknown[], expectedSha: string) {
    const samples = input.map(parsePublicSample)
    if (
        samples.length !== sampleIds.length ||
        new Set(samples.map((s) => s.id)).size !== sampleIds.length
    )
        throw new Error('Missing or duplicate sample')
    if (new Set(samples.map((s) => s.runner)).size !== samples.length)
        throw new Error('Samples must use independent runners')
    const first = samples[0]!
    for (const sample of samples) {
        if (
            !sample.eligible ||
            sample.sourceSha !== expectedSha ||
            sample.node !== first.node ||
            sample.playwright !== first.playwright ||
            sample.cpuCount !== first.cpuCount ||
            sample.effectiveMemoryBytes !== first.effectiveMemoryBytes ||
            sample.constrainedMemoryBytes !== first.constrainedMemoryBytes
        )
            throw new Error('Failed sample or inconsistent environment')
        assertShardCoverage(first.full, [sample.full])
        finalAttempts(timingFromSample(sample))
    }
    const reference = samples.find((sample) => sample.id === 'r1-baseline')!
    const referenceReport = timingFromSample(reference)
    const rounds = [1, 2, 3].map((round) => {
        const baseline = samples.find((s) => s.id === `r${round}-baseline`)!
        const shards = [1, 2].map(
            (shard) => samples.find((s) => s.id === `r${round}-shard-${shard}`)!
        )
        assertShardCoverage(baseline.full, [baseline.selected])
        assertComparable(referenceReport, [timingFromSample(baseline)])
        assertComparable(
            timingFromSample(baseline),
            shards.map(timingFromSample)
        )
        const shardMaxMs = Math.max(...shards.map((s) => s.commandMs))
        return {
            round,
            tests: baseline.full.length,
            baselineMs: baseline.commandMs,
            shardMaxMs,
            shardSumMs: shards.reduce((sum, s) => sum + s.commandMs, 0),
            changePercent: 100 * (shardMaxMs / baseline.commandMs - 1),
        }
    })
    return {
        version: 2,
        sourceSha: expectedSha,
        workers: 2,
        memory: {
            effectiveBytes: benchmarkMemoryLimitBytes,
            hostMinBytes: Math.min(...samples.map((s) => s.hostMemoryBytes)),
            hostMaxBytes: Math.max(...samples.map((s) => s.hostMemoryBytes)),
        },
        rounds,
        scope: 'command duration only; runner queue, image and install excluded; no automatic CI adoption',
    }
}
