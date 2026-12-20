// App Router error recovery may require JavaScript. Serve a complete 404
// document for the HTML reader without reflecting any request input.
export async function GET(
    _request: Request,
    { params }: { params: Promise<{ locale: string }> }
) {
    const ko = (await params).locale === 'ko'
    const locale = ko ? 'ko' : 'en'
    const title = ko ? '요청한 문서를 찾지 못했습니다' : 'Document not found'
    return new Response(
        `<!doctype html><html lang="${locale}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title></head><body><main><h1>${title}</h1>
<a href="/${locale}/read/docs">${ko ? '문서 목록으로' : 'Browse documents'}</a>
</main></body></html>`,
        {
            status: 404,
            headers: {
                'Content-Type': 'text/html; charset=utf-8',
                'Cache-Control': 'no-store',
                'X-Robots-Tag': 'noindex',
            },
        }
    )
}
