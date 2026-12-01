import { createRoot } from 'react-dom/client'
import { NextIntlClientProvider } from 'next-intl'
import { CodeBlockFrame } from '../feature/code-block/ui/code-block-frame'
import { RemoteCodeCopyEnhancer } from '../feature/code-block/ui/remote-code-copy-enhancer'

declare global {
    interface Window {
        codeFixture: { code: string; remoteHtml: string }
        copiedCode?: string
        codeCopyFails?: boolean
        unmountCodeFixture: () => void
        finishCodeCopy?: () => void
    }
}

const { code, remoteHtml } = window.codeFixture
const root = createRoot(document.getElementById('fixture')!)
window.unmountCodeFixture = () => root.unmount()
root.render(
    <NextIntlClientProvider
        locale={document.documentElement.lang}
        messages={{}}
        timeZone="Asia/Seoul"
    >
        <div className="mdx-wrapper">
            <section data-testid="local">
                <CodeBlockFrame code={code} language="TS">
                    <pre className="mdx-code-block">
                        <code>{code}</code>
                    </pre>
                </CodeBlockFrame>
            </section>
            <section data-testid="shiki">
                <CodeBlockFrame code={code} language="TS">
                    <pre className="shiki">
                        <code>{code}</code>
                    </pre>
                </CodeBlockFrame>
            </section>
            <section
                data-testid="remote"
                dangerouslySetInnerHTML={{ __html: remoteHtml }}
            />
            <RemoteCodeCopyEnhancer />
        </div>
    </NextIntlClientProvider>
)
