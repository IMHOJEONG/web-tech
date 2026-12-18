'use client'

import { useEffect } from 'react'
import { restoreArticleFragment } from '../model/restore-article-fragment'

export function ArticleFragmentRestore() {
    useEffect(restoreArticleFragment, [])
    return null
}
