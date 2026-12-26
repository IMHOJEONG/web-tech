import { setTimeout as sleep } from 'node:timers/promises'

const environment = 'Production – web-tech'
const repository = 'https://api.github.com/repos/IMHOJEONG/web-tech'

type Deployment = {
    id: number
    sha: string
    environment: string
    creator: { login: string }
}
type Status = Pick<Deployment, 'environment' | 'creator'> & { state: string }

export function deploymentState(
    sha: string,
    deployment?: Deployment,
    status?: Status
) {
    if (
        !deployment ||
        deployment.sha !== sha ||
        deployment.environment !== environment ||
        deployment.creator?.login !== 'vercel[bot]' ||
        !status
    )
        return 'waiting'
    if (
        status.environment !== environment ||
        status.creator?.login !== 'vercel[bot]'
    )
        return 'failed'
    if (status.state === 'success') return 'ready'
    return ['pending', 'queued', 'in_progress'].includes(status.state)
        ? 'waiting'
        : 'failed'
}

async function github<T>(path: string, token: string): Promise<T> {
    const response = await fetch(repository + path, {
        headers: { Authorization: 'Bearer ' + token },
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw new Error('GitHub request failed')
    return response.json()
}

export async function waitForDeployment(
    sha: string,
    attempts: number,
    read: <T>(path: string) => Promise<T>,
    pause: (ms: number) => Promise<void> = sleep
) {
    if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error('Invalid SHA')
    const query = new URLSearchParams({ sha, environment, per_page: '10' })
    for (let i = 0; i < attempts; i++) {
        if (i) await pause(15000)
        const deployments = await read<Deployment[]>('/deployments?' + query)
        const deployment = deployments.find(
            (d) =>
                d.creator?.login === 'vercel[bot]' &&
                d.environment === environment &&
                d.sha === sha
        )
        if (!deployment) continue
        if (!Number.isSafeInteger(deployment.id))
            throw new Error('Invalid deployment')
        const [latest] = await read<Status[]>(
            '/deployments/' + deployment.id + '/statuses?per_page=1'
        )
        const state = deploymentState(sha, deployment, latest)
        if (state === 'failed') throw new Error('Unsuccessful deployment')
        if (state === 'ready') {
            const ref = await read<{ object: { sha: string } }>(
                '/git/ref/heads/main'
            )
            if (ref.object.sha !== sha) throw new Error('Superseded SHA')
            return deployment.id
        }
    }
    throw new Error('Deployment not ready')
}

if (import.meta.main) {
    try {
        // eslint-disable-next-line turbo/no-undeclared-env-vars -- Direct Node CLI, not a cached Turbo task.
        const { GH_TOKEN, GITHUB_SHA, EXPECTED_DEPLOYMENT } = process.env
        if (!GH_TOKEN || !GITHUB_SHA) throw new Error('Missing CI context')
        const confirm = process.argv.includes('--confirm')
        const id = await waitForDeployment(
            GITHUB_SHA,
            confirm ? 1 : 32,
            <T>(path: string) => github<T>(path, GH_TOKEN)
        )
        if (confirm && EXPECTED_DEPLOYMENT !== String(id))
            throw new Error('Deployment changed')
        console.log('deployment=' + id)
    } catch {
        console.error(
            'Blog production deployment not confirmed for current main.'
        )
        process.exitCode = 1
    }
}
