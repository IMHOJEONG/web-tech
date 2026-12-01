import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { ModeToolbar, Toolbar, type ToolbarMode } from './toolbar'

type ToolbarView =
    | { mode: ToolbarMode; disabled?: boolean }
    | { legacy: { compose?: boolean; edit?: boolean; review?: boolean } }

declare global {
    interface Window {
        toolbarLab: {
            render: (view: ToolbarView) => void
            confirmations: number
            submissions: number
        }
    }
}

const rootElement = document.getElementById('toolbar-root')
if (!rootElement) throw new Error('Toolbar lab root is missing')
const root = createRoot(rootElement)
const lab: Window['toolbarLab'] = {
    confirmations: 0,
    submissions: 0,
    render(view) {
        const onConfirm = () => lab.confirmations++
        flushSync(() => {
            root.render(
                <form
                    onSubmit={(event) => {
                        event.preventDefault()
                        lab.submissions++
                    }}
                >
                    <div id="toolbar-under-test">
                        {'legacy' in view ? (
                            <Toolbar {...view.legacy} onConfirm={onConfirm} />
                        ) : (
                            <ModeToolbar {...view} onConfirm={onConfirm} />
                        )}
                    </div>
                    <button type="button">Next control</button>
                </form>
            )
        })
    },
}

window.toolbarLab = lab
