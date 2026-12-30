import type { Messages } from 'next-intl'

// Server components still read the complete catalog via getTranslations.
const serverOnly = new Set([
    'channelHub',
    'footer',
    'metadata',
    'rootLanding',
    'staticPages',
])

export function clientMessages(messages: Messages) {
    const client = Object.fromEntries(
        Object.entries(messages).filter(([name]) => !serverOnly.has(name))
    )
    const article = messages.articleDetail
    if (article && typeof article === 'object') {
        client.articleDetail = { readingMode: article.readingMode }
    }
    return client
}
