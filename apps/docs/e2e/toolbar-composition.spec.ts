import { expect, test, type Page } from '@playwright/test'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import type {} from './fixtures/toolbar-lab'

const modes = [
    ['compose', 'New draft'],
    ['edit', 'Edit draft'],
    ['review', 'Review draft'],
] as const

let bundle = ''

test.beforeAll(async () => {
    const result = await build({
        entryPoints: [
            fileURLToPath(
                new URL('./fixtures/toolbar-lab.tsx', import.meta.url)
            ),
        ],
        bundle: true,
        write: false,
        format: 'iife',
        platform: 'browser',
        jsx: 'automatic',
    })
    bundle = result.outputFiles[0]!.text
})

test.beforeEach(async ({ page }) => {
    await page.setContent('<div id="toolbar-root"></div>')
    await page.addScriptTag({ content: bundle })
})

async function expectActivationCounts(page: Page, count: number) {
    expect(
        await page.evaluate(() => [
            window.toolbarLab.confirmations,
            window.toolbarLab.submissions,
        ])
    ).toEqual([count, count])
}

test('legacy callers retain every flag combination and omitted flags', async ({
    page,
}) => {
    const toolbar = page.locator('#toolbar-under-test')
    const labels = toolbar.locator('p')
    await page.evaluate(() => window.toolbarLab.render({ legacy: {} }))
    await expect(labels).toHaveCount(0)
    await expect(toolbar.getByRole('button', { name: 'Confirm' })).toHaveCount(
        1
    )

    for (let mask = 0; mask < 8; mask++) {
        await page.evaluate((mask) => {
            window.toolbarLab.render({
                legacy: {
                    compose: Boolean(mask & 1),
                    edit: Boolean(mask & 2),
                    review: Boolean(mask & 4),
                },
            })
        }, mask)
        const expected = modes
            .filter((_, position) => mask & (1 << position))
            .map(([, label]) => label)
        await expect(labels).toHaveCount(expected.length)
        if (expected.length) await expect(labels).toHaveText(expected)
        await expect(
            toolbar.getByRole('button', { name: 'Confirm' })
        ).toHaveCount(1)
    }
})

test('switching the new mode updates the label without replacing the focused button', async ({
    page,
}) => {
    await page.evaluate(() => window.toolbarLab.render({ mode: 'compose' }))
    const confirm = page.getByRole('button', { name: 'Confirm' })
    await confirm.focus()
    const originalButton = await confirm.elementHandle()
    const labels = page.locator('#toolbar-under-test p')

    for (const [mode, label] of modes) {
        await page.evaluate((mode) => window.toolbarLab.render({ mode }), mode)
        await expect(labels).toHaveText([label])
        await expect(confirm).toBeFocused()
        expect(await originalButton.evaluate((node) => node.isConnected)).toBe(
            true
        )
    }
})

test('activation still calls the action once and retains native form submission', async ({
    page,
}) => {
    const confirm = page.getByRole('button', { name: 'Confirm' })
    await page.evaluate(() =>
        window.toolbarLab.render({ legacy: { edit: true } })
    )
    await confirm.click()
    await expectActivationCounts(page, 1)
    await page.evaluate(() => window.toolbarLab.render({ mode: 'edit' }))
    await confirm.click()
    await expectActivationCounts(page, 2)
    await confirm.press('Enter')
    await expectActivationCounts(page, 3)
    await confirm.press('Space')
    await expectActivationCounts(page, 4)
})

test('disabled is independent of mode and excludes the button from Tab order', async ({
    page,
}) => {
    const confirm = page.getByRole('button', { name: 'Confirm' })
    const labels = page.locator('#toolbar-under-test p')
    for (const [mode, label] of modes) {
        await page.evaluate(
            (mode) => window.toolbarLab.render({ mode, disabled: true }),
            mode
        )
        await expect(labels).toHaveText([label])
        await expect(confirm).toBeDisabled()
        await confirm.evaluate((button: HTMLButtonElement) => {
            button.click()
        })
    }
    await page.keyboard.press('Tab')
    await expect(
        page.getByRole('button', { name: 'Next control' })
    ).toBeFocused()
    await page.keyboard.press('Enter')
    await expectActivationCounts(page, 0)
})
