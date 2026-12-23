import { ArrowRight } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

interface RecommendedColumnsProps {
  posts: PostListData[]
  variant?: 'featured' | 'next'
}

const formatDisplayDate = (dateString: string) => {
  const datePart = dateString.split(' ')[0] ?? dateString
  return datePart.replaceAll('-', '.')
}

const RecommendedColumns = ({
  posts,
  variant = 'next',
}: RecommendedColumnsProps) => {
  if (posts.length === 0) {
    return null
  }

  const isFeatured = variant === 'featured'

  return (
    <section
      aria-label={isFeatured ? '대표 칼럼' : '다음 읽을 칼럼 추천'}
      className={
        isFeatured
          ? 'mb-10 rounded-2xl border border-primary-100 bg-primary-50/80 p-5 sm:p-6 dark:border-primary-800 dark:bg-primary-900/50'
          : 'mt-12 border-t border-primary-100 pt-8 dark:border-primary-800'
      }
    >
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-primary-300 px-2.5 py-0.5 text-[11px] font-semibold text-white dark:bg-primary-200 dark:text-primary-950">
            {isFeatured ? '대표 칼럼' : '다음으로 읽을 글'}
          </span>
          <h2 className="mt-2 text-lg font-bold tracking-tight text-primary-300 sm:text-xl dark:text-primary-100">
            {isFeatured
              ? '링크 보기 전에, 대표 칼럼부터 읽어 보세요'
              : '이 글과 이어서 읽기 좋은 칼럼'}
          </h2>
          {isFeatured && (
            <p className="mt-1 text-sm text-secondary-500 dark:text-primary-200">
              실무 AI 도입과 자동화 경험을 정리한 Lydia&apos;s AX의 핵심 글입니다.
            </p>
          )}
        </div>
        <Link
          href="/posts"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-300 no-underline transition-opacity hover:opacity-75 dark:text-primary-200"
        >
          <span>전체 글 보기</span>
          <ArrowRight size={14} aria-hidden />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {posts.map((post) => {
          const category = post.frontmatter.categories?.[0]
          const hasThumbnail = typeof post.frontmatter.thumbnail === 'string' && post.frontmatter.thumbnail.trim() !== ''

          return (
            <Link
              key={post.slug}
              href={`/${post.slug}`}
              prefetch
              className="group flex flex-col overflow-hidden rounded-xl border border-primary-100 bg-background no-underline transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-300/60 hover:shadow-md dark:border-primary-800 dark:bg-primary-950/60 dark:hover:border-primary-500"
            >
              {hasThumbnail && (
                <div className="aspect-video w-full overflow-hidden border-b border-primary-100/80 bg-primary-50 dark:border-primary-800 dark:bg-primary-900">
                  <Image
                    src={post.frontmatter.thumbnail}
                    alt={post.frontmatter.title}
                    width={480}
                    height={270}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
              )}

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2 text-[11px] text-secondary-500 dark:text-primary-200">
                  {category !== undefined && category !== ''
                    ? (
                        <span className="rounded bg-primary-50 px-1.5 py-0.5 font-semibold text-primary-300 dark:bg-primary-900 dark:text-primary-200">
                          {category}
                        </span>
                      )
                    : <span />}
                  <time dateTime={post.frontmatter.date.split(' ')[0]}>
                    {formatDisplayDate(post.frontmatter.date)}
                  </time>
                </div>

                <h3 className="mt-2 line-clamp-2 text-[15px] font-bold leading-snug text-foreground transition-colors group-hover:text-primary-300 dark:group-hover:text-primary-200">
                  {post.frontmatter.title}
                </h3>

                {post.postAbstract && (
                  <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-gray-dark">
                    {post.postAbstract}
                  </p>
                )}

                <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary-300 dark:text-primary-200">
                  <span>읽어 보기</span>
                  <ArrowRight
                    size={13}
                    aria-hidden
                    className="transition-transform duration-200 group-hover:translate-x-0.5"
                  />
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

export default RecommendedColumns
