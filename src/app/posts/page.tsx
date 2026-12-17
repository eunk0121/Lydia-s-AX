import type { Metadata } from 'next'
import { Suspense } from 'react'
import BlogSidebar from '@/components/posts/BlogSidebar'
import PostsPageClient from '@/components/posts/PostPageClient'
import SearchInput from '@/components/posts/SearchInput'
import { buildWebsiteJsonLd } from '@/lib/buildJsonLd'
import { buildMetadata } from '@/lib/buildMetadata'
import { getConfig } from '@/services/config'
import { getAllPosts } from '@/services/content'

export function generateMetadata(): Metadata {
  const config = getConfig()
  const translation = config.translation

  return buildMetadata({
    title: `${translation.posts.title} - ${config.title}`,
    description: `${config.title}${translation.posts.description} - ${config.description}`,
    urlPath: '/posts',
    ogType: 'website',
    image: config.avatar,
  })
}

export default async function PostsPage() {
  const config = getConfig()
  const translation = config.translation
  const posts = await getAllPosts('list')

  const jsonLd = buildWebsiteJsonLd({
    title: `${translation.posts.title} - ${config.title}`,
    description: config.title + translation.posts.description,
    urlPath: '/posts',
    image: config.avatar,
  })

  const categories = Array.from(new Set(posts.flatMap(post => post.frontmatter.categories || [])))
  const tags = Array.from(new Set(posts.flatMap(post => post.frontmatter.tags || [])))

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <div className="flex flex-col gap-12 lg:flex-row lg:items-start lg:gap-10">
          <div className="min-w-0 flex-1">
            <Suspense fallback={null}>
              <SearchInput categories={categories} tags={tags} translation={translation} />

              <PostsPageClient
                posts={posts}
                translation={translation}
                postsPerPage={Math.min(15, config.postsPerPage ?? 9)}
              />
            </Suspense>
          </div>

          <BlogSidebar config={config} posts={posts} />
        </div>
      </div>
    </>
  )
}
