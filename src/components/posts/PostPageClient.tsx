'use client'

import { backToTop, clamp } from '@zl-asica/react'
import { useSearchParams } from 'next/navigation'
import { useMemo } from 'react'
import { Pagination } from '@/components/ui'
import { useSearchedPosts, useUpdateURL } from '@/hooks'
import PostListLayout from './PostList'

interface PostPageClientProps {
  posts: PostListData[]
  translation: Translation
  postsPerPage: number
}

const PostPageClient = ({
  posts,
  translation,
  postsPerPage,
}: PostPageClientProps) => {
  const updateURL = useUpdateURL()
  const searchParams = useSearchParams()

  const filteredPosts = useSearchedPosts(posts, searchParams)
  const totalPages = Math.ceil(filteredPosts.length / postsPerPage)

  const currentPage = useMemo(
    () => clamp(Number(searchParams.get('page') ?? '1'), 1, totalPages),
    [searchParams, totalPages],
  )

  const handleCurrentPageChange = (page: number) => {
    backToTop(10)()
    updateURL({ page })
  }

  const currentPosts = filteredPosts.slice(
    (currentPage - 1) * postsPerPage,
    currentPage * postsPerPage,
  )

  const activeCategory = searchParams.get('category')
  const activeTag = searchParams.get('tag')
  const headingLabel = activeCategory !== null && activeCategory !== ''
    ? activeCategory
    : activeTag !== null && activeTag !== ''
      ? `#${activeTag}`
      : '전체글'

  return (
    <>
      {/* Active filter header */}
      <div className="mb-6 flex items-baseline justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <div className="flex items-baseline gap-2">
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            {headingLabel}
          </h1>
          <span className="text-sm text-zinc-400">{filteredPosts.length}</span>
        </div>
      </div>

      {/* Post List */}
      {filteredPosts.length === 0 && (
        <p className="py-12 text-center text-sm text-zinc-500">
          {translation.search.noResultsFound}
        </p>
      )}

      <PostListLayout posts={currentPosts} translation={translation} />

      {/* Pagination */}
      <Pagination
        totalPages={totalPages}
        currentPage={currentPage}
        setCurrentPage={handleCurrentPageChange}
        translation={translation}
      />
    </>
  )
}

export default PostPageClient
