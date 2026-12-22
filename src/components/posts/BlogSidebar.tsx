import type { Config } from '@/schemas'
import { ArrowUpRight } from 'lucide-react'
import Link from 'next/link'
import SocialMediaLinks from '@/components/common/SocialMediaLinks'
import FriendLinkAvatar from './FriendLinkAvatar'

interface BlogSidebarProps {
  config: Config
  posts: PostListData[]
  activeCategory?: string
  activeTag?: string
}

const BlogSidebar = ({
  config,
  posts,
  activeCategory = '',
  activeTag = '',
}: BlogSidebarProps) => {
  const categoryCounts = new Map<string, number>()
  const tagCounts = new Map<string, number>()

  for (const post of posts) {
    for (const category of post.frontmatter.categories ?? []) {
      categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1)
    }
    for (const tag of post.frontmatter.tags ?? []) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
    }
  }

  const categories = Array.from(categoryCounts.entries())
  const tags = Array.from(tagCounts.entries())
  const friendLinks = config.friendLinks ?? []

  return (
    <aside className="w-full shrink-0 lg:w-64 xl:w-72 lg:border-l lg:border-zinc-200 lg:pl-8 dark:lg:border-zinc-800">
      <div className="space-y-8 lg:sticky lg:top-24">
        {/* Featured Editorial Profile Card (no character illustration) */}
        <section
          aria-label={config.title}
          className="rounded-2xl bg-primary-300 p-5 text-primary-50 dark:border dark:border-primary-800 dark:bg-primary-900/95"
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-sm font-bold tracking-tight text-primary-300"
              aria-hidden
            >
              AX
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-bold tracking-tight text-white">
                {config.title}
              </p>
              <p className="truncate text-xs text-primary-200">
                {config.author.name}
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-primary-100">
            {config.slogan}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-primary-500/40 pt-4">
            <div>
              <p className="text-lg font-bold text-white">{posts.length}</p>
              <p className="text-xs text-primary-200">작성한 글</p>
            </div>
            <div>
              <p className="text-lg font-bold text-white">{categories.length}</p>
              <p className="text-xs text-primary-200">카테고리</p>
            </div>
          </div>

          <div className="mt-4 border-t border-primary-500/40 pt-3">
            <SocialMediaLinks
              socialMedia={config.socialMedia}
              iconSize={18}
              className="mx-0 mb-0 justify-start gap-3 space-x-0 text-primary-100 [&_a:hover]:text-white"
            />
          </div>
        </section>

        {/* Categories (Jojoldu-style vertical list) */}
        <section aria-label="카테고리">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              카테고리
            </h2>
          </div>
          <ul className="space-y-1.5 text-sm">
            <li>
              <Link
                href="/posts"
                className={`flex items-center justify-between rounded-md py-1 transition-colors ${
                  activeCategory === '' && activeTag === ''
                    ? 'font-semibold text-foreground'
                    : 'text-zinc-600 hover:text-foreground dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                <span>전체글</span>
                <span className="text-xs text-zinc-400">{posts.length}</span>
              </Link>
            </li>
            {categories.map(([category, count]) => {
              const isSelected = activeCategory === category
              return (
                <li key={category}>
                  <Link
                    href={`/posts?category=${encodeURIComponent(category)}`}
                    className={`flex items-center justify-between rounded-md py-1 transition-colors ${
                      isSelected
                        ? 'font-semibold text-foreground'
                        : 'text-zinc-600 hover:text-foreground dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    <span>{category}</span>
                    <span className="text-xs text-zinc-400">{count}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>

        {/* Tags */}
        {tags.length > 0 && (
          <section aria-label="태그" className="border-t border-zinc-200 pt-6 dark:border-zinc-800">
            <h2 className="mb-3 text-xs font-semibold tracking-wider text-zinc-400 uppercase">
              태그
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {tags.map(([tag]) => {
                const isSelected = activeTag === tag
                return (
                  <Link
                    key={tag}
                    href={`/posts?tag=${encodeURIComponent(tag)}`}
                    className={`rounded-md border px-2.5 py-1 text-xs whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'border-primary-300 bg-primary-300 font-medium text-white dark:border-primary-200 dark:bg-primary-200 dark:text-primary-950'
                        : 'border-primary-100 bg-primary-50 text-secondary-500 hover:border-primary-300 hover:text-primary-300 dark:border-primary-800 dark:bg-primary-900 dark:text-primary-200 dark:hover:border-primary-500 dark:hover:text-white'
                    }`}
                  >
                    #
                    {tag}
                  </Link>
                )
              })}
            </div>
          </section>
        )}

        {/* Recommended Links */}
        {friendLinks.length > 0 && (
          <section aria-label="추천 링크" className="border-t border-zinc-200 pt-6 dark:border-zinc-800">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                추천 링크
              </h2>
              <Link
                href="/friends"
                className="text-xs text-zinc-500 transition-colors hover:text-foreground dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                더보기
              </Link>
            </div>
            <ul className="space-y-2">
              {friendLinks.slice(0, 5).map(item => (
                <li key={item.link}>
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between gap-2.5 rounded-lg border border-zinc-200/80 px-3 py-2 text-sm text-zinc-700 transition-colors hover:border-zinc-400 hover:text-foreground dark:border-zinc-800 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:text-white"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <FriendLinkAvatar
                        src={item.img}
                        alt={`${item.title ?? item.link} 로고`}
                      />
                      <span className="truncate font-medium">{item.title ?? item.link}</span>
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground dark:group-hover:text-white" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  )
}

export default BlogSidebar
