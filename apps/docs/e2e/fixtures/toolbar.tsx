import type { ReactNode } from 'react'

const modeCopy = {
    compose: 'New draft',
    edit: 'Edit draft',
    review: 'Review draft',
} as const

export type ToolbarMode = keyof typeof modeCopy

type ToolbarActions = {
    disabled?: boolean
    onConfirm: () => void
}

type LegacyToolbarProps = ToolbarActions & {
    compose?: boolean
    edit?: boolean
    review?: boolean
}

type ModeToolbarProps = ToolbarActions & { mode: ToolbarMode }

function ToolbarFrame({
    children,
    disabled,
    onConfirm,
}: ToolbarActions & { children: ReactNode }) {
    return (
        <div>
            {children}
            <button disabled={disabled} onClick={onConfirm}>
                Confirm
            </button>
        </div>
    )
}

export function Toolbar({
    compose,
    edit,
    review,
    ...actions
}: LegacyToolbarProps) {
    // Legacy callers may supply no mode or several modes at once.
    return (
        <ToolbarFrame {...actions}>
            {compose && <p>{modeCopy.compose}</p>}
            {edit && <p>{modeCopy.edit}</p>}
            {review && <p>{modeCopy.review}</p>}
        </ToolbarFrame>
    )
}

export function ModeToolbar({ mode, ...actions }: ModeToolbarProps) {
    return (
        <ToolbarFrame {...actions}>
            <p>{modeCopy[mode]}</p>
        </ToolbarFrame>
    )
}
