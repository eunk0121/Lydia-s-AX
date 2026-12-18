import Image from 'next/image'
import Link from 'next/link'

interface PostListProps {
  posts: PostListData[]
  translation: Translation
}

const formatDisplayDate = (dateString: string) => {
  const datePart = dateString.split(' ')[0] ?? dateString
  return datePart.replaceAll('-', '.')
}

const PostList = ({ posts, translation }: PostListProps) => {
  return (
    <div className="mb-12 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post, index) => {
        const postTitle = post.frontmatter.title
        const postRedirect = post.frontmatter.redirect !== undefined && post.frontmatter.redirect !== ''
        const postLink = postRedirect
          ? post.frontmatter.redirect as string
          : `/${post.slug}`
        const primaryCategory = post.frontmatter.categories?.[0]

        return (
          <article key={post.slug} className="group flex flex-col">
            {/* Thumbnail */}
            <Link
              href={postLink}
              target={postRedirect ? '_blank' : '_self'}
              aria-label={`${translation.post.readMore} ${postTitle}`}
              prefetch
              className="block aspect-video w-full overflow-hidden rounded-lg border border-zinc-200/80 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <Image
                src={post.frontmatter.thumbnail}
                alt={`${translation.post.thumbnail} ${postTitle}`}
                width={640}
                height={360}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                priority={index < 3}
              />
            </Link>

            {/* Title, Excerpt & Meta */}
            <div className="mt-3.5 flex flex-1 flex-col">
              <Link
                href={postLink}
                target={postRedirect ? '_blank' : '_self'}
                aria-label={`${translation.post.readMore} ${postTitle}`}
                className="no-underline"
              >
                <h2 className="line-clamp-2 text-[16px] font-semibold leading-snug text-foreground transition-colors group-hover:text-zinc-600 dark:group-hover:text-zinc-300">
                  {postTitle}
                </h2>
              </Link>

              {post.postAbstract && (
                <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {post.postAbstract}
                </p>
              )}

              <div className="mt-2.5 flex items-center gap-2 text-xs text-zinc-400 dark:text-zinc-500">
                <time dateTime={post.frontmatter.date.split(' ')[0]}>
                  {formatDisplayDate(post.frontmatter.date)}
                </time>
                {primaryCategory !== undefined && primaryCategory !== '' && (
                  <>
                    <span aria-hidden>·</span>
                    <span className="truncate">{primaryCategory}</span>
                  </>
                )}
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}

export default PostList
