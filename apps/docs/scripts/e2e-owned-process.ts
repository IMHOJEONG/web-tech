import { spawn, type ChildProcess } from 'node:child_process'
import type { Writable } from 'node:stream'
import { finished } from 'node:stream/promises'
import { acquireBenchmarkLease } from './e2e-performance.ts'

export async function runOwnedProcess(
    command: string,
    args: string[],
    options: { cwd: string; env: NodeJS.ProcessEnv; log: Writable }
): Promise<number | null> {
    const { log } = options
    let child: ChildProcess | undefined
    let closed = false
    let stopping = false
    let interrupted = false
    let logFailed = false
    let spawnFailed = false
    let killTimer: ReturnType<typeof setTimeout> | undefined
    const signalChild = (signal: NodeJS.Signals) => {
        if (!child?.pid || closed) return
        try {
            process.kill(
                process.platform === 'win32' ? child.pid : -child.pid,
                signal
            )
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ESRCH')
                spawnFailed = true
        }
    }
    const stop = () => {
        if (stopping || closed) return
        stopping = true
        signalChild('SIGTERM')
        killTimer = setTimeout(() => signalChild('SIGKILL'), 2000)
        killTimer.unref()
    }
    const onLogError = () => {
        logFailed = true
        stop()
    }
    log.on('error', onLogError)
    const logFinished = finished(log).then(
        () => true,
        () => {
            logFailed = true
            stop()
            return false
        }
    )
    const onSignal = () => {
        interrupted = true
        stop()
    }
    let childClosed: Promise<number | null> | undefined
    try {
        if (log.destroyed) throw new Error('Private benchmark log failed')
        child = spawn(command, args, {
            cwd: options.cwd,
            env: options.env,
            detached: process.platform !== 'win32',
            stdio: ['ignore', 'pipe', 'pipe'],
        })
        childClosed = new Promise<number | null>((resolve) => {
            child!.once('error', () => {
                spawnFailed = true
            })
            child!.once('close', (code) => {
                closed = true
                clearTimeout(killTimer)
                resolve(code)
            })
        })
        process.once('SIGINT', onSignal)
        process.once('SIGTERM', onSignal)
        child.stdout!.pipe(log, { end: false })
        child.stderr!.pipe(log, { end: false })
        const code = await childClosed
        if (!log.destroyed && !log.writableEnded) log.end()
        await logFinished
        if (logFailed) throw new Error('Private benchmark log failed')
        if (spawnFailed)
            throw new Error('Benchmark child failed to start or stop')
        if (interrupted) throw new Error('Benchmark interrupted')
        return code
    } finally {
        if (child && !closed) {
            stop()
            await childClosed
        }
        clearTimeout(killTimer)
        process.removeListener('SIGINT', onSignal)
        process.removeListener('SIGTERM', onSignal)
        child?.stdout?.unpipe(log)
        child?.stderr?.unpipe(log)
        if (!log.destroyed && !log.writableEnded) log.end()
        await logFinished
        log.removeListener('error', onLogError)
    }
}

export async function withBenchmarkLease<T>(
    checkout: string,
    action: (run: typeof runOwnedProcess) => Promise<T>
): Promise<T> {
    const release = acquireBenchmarkLease(checkout)
    let processReady = true
    let started = false
    let completed = false
    const run: typeof runOwnedProcess = async (...args) => {
        if (!processReady)
            throw new Error(
                'Previous benchmark process has not completed normally'
            )
        // A runner's close does not prove its detached browsers have exited.
        processReady = false
        started = true
        const code = await runOwnedProcess(...args)
        if (code === 0) processReady = true
        return code
    }
    const retainedLeaseError = (cause?: unknown) =>
        new Error(
            'Benchmark process did not complete normally; checkout lease retained. Verify owned browser and server processes have exited before manual recovery.',
            { cause }
        )
    try {
        const result = await action(run)
        if (!processReady) throw retainedLeaseError()
        completed = true
        return result
    } catch (error) {
        if (started) throw retainedLeaseError(error)
        throw error
    } finally {
        if (!started || completed) release()
    }
}
