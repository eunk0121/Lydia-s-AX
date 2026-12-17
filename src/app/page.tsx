import Link from 'next/link'
import BlogSidebar from '@/components/posts/BlogSidebar'
import PostList from '@/components/posts/PostList'
import { buildWebsiteJsonLd } from '@/lib/buildJsonLd'
import { getConfig } from '@/services/config'
import { getAllPosts } from '@/services/content'

async function Home() {
  const config = getConfig()
  const posts = await getAllPosts('list')

  const jsonLd = buildWebsiteJsonLd({
    title: config.title,
    description: config.description,
    urlPath: '/',
    image: config.avatar,
  })

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
        <div className="flex flex-col gap-12 lg:flex-row lg:items-start lg:gap-10">
          {/* Main Editorial Grid */}
          <div className="min-w-0 flex-1">
            <div className="mb-6 flex items-baseline justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <div className="flex items-baseline gap-2">
                <h2 className="text-lg font-bold tracking-tight text-foreground">
                  전체글
                </h2>
                <span className="text-sm text-zinc-400">{posts.length}</span>
              </div>
              <Link
                href="/posts"
                className="text-sm text-zinc-500 transition-colors hover:text-foreground dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                검색 · 필터
              </Link>
            </div>

            {posts.length > 0
              ? (
                  <PostList posts={posts} translation={config.translation} />
                )
              : (
                  <p className="py-16 text-center text-sm text-zinc-500">
                    {config.translation.search.noResultsFound}
                  </p>
                )}
          </div>

          {/* Right Sidebar */}
          <BlogSidebar config={config} posts={posts} />
        </div>
      </div>
    </>
  )
}

export default Home
