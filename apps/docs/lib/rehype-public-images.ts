type ImageNode = {
    type: string
    tagName?: string
    properties?: { src?: unknown; alt?: unknown; 'data-zoomable'?: boolean }
    children?: ImageNode[]
}

// File previews resolve relative assets; the website serves the same assets at /.
export function normalizePublicImageSource(src: string) {
    const match = src.match(
        /^(?:\.\.\/)+public\/((?:[\w-]+\/)*[\w-]+\.(?:png|jpe?g|webp|gif|svg))$/
    )
    return match ? `/${match[1]}` : src
}

export function rehypePublicImages() {
    function visit(node: ImageNode, standalone: boolean): void {
        if (node.type === 'element' && node.tagName === 'img') {
            const props = node.properties
            if (props && typeof props.src === 'string') {
                const src = normalizePublicImageSource(props.src)
                props.src = src
                // Only standalone captures. A linked image keeps its own destination.
                if (
                    standalone &&
                    props.alt &&
                    /^\/diagrams\/[\w/-]+\.(?:webp|png|jpe?g)$/i.test(src)
                ) {
                    props['data-zoomable'] = true
                }
            }
        }
        const onlyChildOfParagraph =
            node.tagName === 'p' && node.children?.length === 1
        node.children?.forEach((child) => visit(child, onlyChildOfParagraph))
    }
    return (tree: ImageNode) => visit(tree, false)
}
