import { cn } from '@web-tech/ui/lib/utils'
import type { MDXComponents } from 'mdx/types'
import Image, { type ImageProps } from 'next/image'
import { ZoomableImage } from '~/feature/article-image/ui/zoomable-image'
import { getArticleDiagramSources } from '~/lib/article-diagram-sources'
import { isValidElement, type ReactNode } from 'react'
import {
    getCalloutVariantFromChildren,
    getNodeTextContent,
    stripCalloutMarkerFromNode,
} from '~/feature/callout/model/react-callout'
import { getCalloutLabel } from '~/feature/callout/model/callout'
import {
    highlightCode,
    isDiffLanguage,
} from '~/feature/code-block/lib/highlight-code'
import { CodeBlockFrame } from '~/feature/code-block/ui/code-block-frame'
import { slugifyHeading } from '~/lib/slugify-heading'

export const commonCss = [
    'dark:text-[var(--hf-text-primary)]',
    'text-[var(--hf-text-primary)]',
]

function getCodeText(node: ReactNode): string {
    return getNodeTextContent(node)
}

function getCodeLanguage(node: ReactNode): string {
    if (!isValidElement<{ className?: string; children?: ReactNode }>(node)) {
        return 'CODE'
    }

    const className = node.props.className ?? ''
    const language = className
        .split(/\s+/)
        .find((value) => value.startsWith('language-'))
        ?.replace('language-', '')
        .trim()

    return language ? language.toUpperCase() : 'CODE'
}

export const components = {
    h1: ({ children, id }) => (
        <h1
            className={cn('mdx-h1 scroll-mt-24', ...commonCss)}
            id={id ?? slugifyHeading(children)}
        >
            {children}
        </h1>
    ),
    h2: ({ children, id }) => (
        <h2
            className={cn('mdx-h2 scroll-mt-24', ...commonCss)}
            id={id ?? slugifyHeading(children)}
        >
            {children}
        </h2>
    ),
    h3: ({ children, id }) => (
        <h3
            className={cn('mdx-h3 scroll-mt-24', ...commonCss)}
            id={id ?? slugifyHeading(children)}
        >
            {children}
        </h3>
    ),
    h4: ({ children, id }) => (
        <h4
            className={cn('mdx-h4 scroll-mt-24', ...commonCss)}
            id={id ?? slugifyHeading(children)}
        >
            {children}
        </h4>
    ),
    p: ({ children }) => (
        <p className={cn('mdx-p', ...commonCss)}>{children}</p>
    ),

    ul: ({ children }) => (
        <ul className={cn('mdx-ul', ...commonCss)}>{children}</ul>
    ),
    ol: ({ children }) => (
        <ol className={cn('mdx-ol', ...commonCss)}>{children}</ol>
    ),
    li: ({ children }) => (
        <li className={cn('mdx-li', ...commonCss)}>{children}</li>
    ),

    a: (props) => <a {...props} className={cn('mdx-a', ...commonCss)} />,

    blockquote: ({ children }) => {
        const calloutVariant = getCalloutVariantFromChildren(children)

        if (calloutVariant) {
            const strippedChildren = stripCalloutMarkerFromNode(children).node
            const label = getCalloutLabel(calloutVariant)

            return (
                <aside
                    aria-label={label}
                    className={cn(
                        'mdx-callout',
                        `mdx-callout--${calloutVariant}`,
                        ...commonCss
                    )}
                    role="note"
                >
                    <p className="mdx-callout__label">{label}</p>
                    <div className="mdx-callout__content">
                        {strippedChildren}
                    </div>
                </aside>
            )
        }

        return (
            <blockquote className={cn('mdx-blockquote', ...commonCss)}>
                {children}
            </blockquote>
        )
    },

    table: ({ children }) => (
        <div
            className="mdx-table-scroll"
            role="region"
            aria-label="문서 표"
            tabIndex={0}
        >
            <table className="mdx-table">{children}</table>
        </div>
    ),

    code: ({ children, className, ...props }) => {
        const isInline =
            !className &&
            (typeof children === 'string' || typeof children === 'number')

        return (
            <code
                {...props}
                className={cn(isInline && 'mdx-inline-code', className)}
            >
                {children}
            </code>
        )
    },

    pre: ({ children, className, ...props }) => {
        const code = getCodeText(children)
        const language = getCodeLanguage(children)

        if (className?.includes('shiki') && !isDiffLanguage(language)) {
            return (
                <CodeBlockFrame code={code} language={language}>
                    <pre {...props} tabIndex={0} className={className}>
                        {children}
                    </pre>
                </CodeBlockFrame>
            )
        }

        return (
            <CodeBlockFrame code={code} language={language}>
                <pre
                    {...props}
                    tabIndex={0}
                    className={cn('mdx-code-block', commonCss)}
                    style={
                        className?.includes('shiki') ? undefined : props.style
                    }
                >
                    <code
                        className="mdx-code-block__code"
                        dangerouslySetInnerHTML={{
                            __html: highlightCode(code, language),
                        }}
                    />
                </pre>
            </CodeBlockFrame>
        )
    },

    img: (props) => {
        const { 'data-zoomable': zoomable, ...imageProps } =
            props as typeof props & {
                'data-zoomable'?: boolean
            }
        const loading =
            props.loading ??
            (props.fetchPriority === 'high' ? 'eager' : undefined)
        const diagram = getArticleDiagramSources(props.src)
        if (diagram) {
            return (
                <picture className="mdx-diagram">
                    <source
                        media="(min-width: 640px)"
                        srcSet={diagram.landscape}
                        width={1600}
                        height={diagram.landscapeHeight}
                    />
                    <Image
                        {...(imageProps as ImageProps)}
                        src={diagram.portrait}
                        alt={props.alt ?? ''}
                        className="mdx-img"
                        width={720}
                        height={diagram.portraitHeight}
                        style={{ width: '100%', height: 'auto' }}
                        unoptimized
                        loading={loading}
                    />
                </picture>
            )
        }
        // Preserve old remote Markdown images whose intrinsic size is unknown.
        const image =
            typeof imageProps.src !== 'object' &&
            !(Number(props.width) > 0 && Number(props.height) > 0) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    className={cn('mdx-img', ...commonCss)}
                    decoding="async"
                    style={{ width: '100%', height: 'auto' }}
                    {...imageProps}
                    loading={loading ?? 'lazy'}
                />
            ) : (
                <Image
                    className={cn('mdx-img', ...commonCss)}
                    sizes="auto, (min-width: 1088px) 1024px, (min-width: 768px) calc(100vw - 64px), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)"
                    style={{ width: '100%', height: 'auto' }}
                    {...(imageProps as ImageProps)}
                    loading={loading}
                />
            )
        if (!zoomable || typeof imageProps.src !== 'string' || !imageProps.alt)
            return image
        return (
            <ZoomableImage src={imageProps.src} alt={imageProps.alt}>
                {image}
            </ZoomableImage>
        )
    },
} satisfies MDXComponents
