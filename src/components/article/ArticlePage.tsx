import type { ReactNode } from 'react'
import type { Config } from '@/schemas'
import dynamic from 'next/dynamic'
import { CustomImage } from '@/components/ui'
import CategoriesTagsList from './CategoriesTagsList'
import MarkdownContent from './parser'
import { MarkdownArticleInteractions } from './parser/MarkdownArticleInteractions'
import RecommendedColumns from './RecommendedColumns'
import TOC from './TOC'

const CopyrightInfo = dynamic(async () => import('./CopyrightInfo'))
const TwikooComments = dynamic(async () => import('./comments/TwikooComments'))
const DisqusComments = dynamic(async () => import('./comments/DisqusComments'))

interface MetaInfoProps {
  title?: string
  author: string
  date: string
}

const MetaInfo = ({
  title,
  author,
  date,
}: MetaInfoProps) => {
  const hasOverlayTitle = title !== undefined && title.trim() !== ''

  return (
    <div
      className={
        hasOverlayTitle
          ? 'absolute inset-x-0 bottom-0 p-4 text-white sm:p-6'
          : 'mt-2 flex items-center'
      }
    >
      {hasOverlayTitle && (
        <h1 className="text-xl font-bold leading-snug sm:text-2xl md:text-3xl">{title}</h1>
      )}
      <p className={`flex items-center ${hasOverlayTitle ? 'mt-1.5 text-sm sm:text-base' : 'left-1 ml-2'}`}>
        {author}
        <span className="mx-3 text-2xl">•</span>
        {date.split(' ')[0]}
      </p>
    </div>
  )
}

interface ArticlePageProps {
  config: Config
  post: FullPostData
  topSlot?: ReactNode
  recommendedPosts?: PostListData[]
}

const ArticlePage = ({
  config,
  post,
  topSlot,
  recommendedPosts = [],
}: ArticlePageProps) => {
  const translation = config.translation

  return (
    <article className="container mx-auto p-6 pb-2 mt-5 motion-safe:animate-mask-reveal">
      {post.frontmatter.showThumbnail
        ? (
            <div className="relative mx-auto aspect-video w-full max-w-3xl overflow-hidden rounded-lg border border-zinc-200/80 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900">
              <CustomImage
                src={post.frontmatter.thumbnail}
                alt={`${translation.post.thumbnail} ${post.frontmatter.title}`}
                width={1200}
                height={675}
                className="h-full w-full object-cover"
                blurDataURL={config.background}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/35 to-black/10"></div>
              <MetaInfo
                title={post.frontmatter.title}
                author={post.frontmatter.author}
                date={post.frontmatter.date}
              />
            </div>
          )
        : (
            <div className="mx-auto mb-5 w-full max-w-3xl">
              <h1 className="text-3xl font-bold">{post.frontmatter.title}</h1>
              {post.slug.toLowerCase() !== 'about' && post.slug.toLowerCase() !== 'friends' && (
                <MetaInfo
                  author={post.frontmatter.author}
                  date={post.frontmatter.date}
                />
              )}
            </div>
          )}

      {/* TODO: Change max-w-3xl to max-w-5xl */}
      <div className="mx-auto my-10 w-full max-w-3xl">
        {(post.frontmatter.categories || post.frontmatter.tags) && (
          <ul className="mx-auto mt-5 flex flex-col gap-4">
            <CategoriesTagsList
              type="category"
              translation={translation}
              items={post.frontmatter.categories}
            />
            <CategoriesTagsList
              type="tag"
              translation={translation}
              items={post.frontmatter.tags}
            />
          </ul>
        )}
        {Array.isArray(post.toc) && post.toc.length > 0 && (
          <TOC
            items={post.toc}
            translation={translation}
            autoSlug={post.frontmatter.autoSlug}
            showThumbnail={post.frontmatter.showThumbnail}
          />
        )}

        {topSlot}

        {/* Main Content */}
        <MarkdownContent post={post} translation={translation} />
        <MarkdownArticleInteractions />

        {post.frontmatter.showLicense && (
          <CopyrightInfo
            author={post.frontmatter.author}
            siteUrl={config.siteUrl}
            title={post.frontmatter.title}
            creativeCommons={config.creativeCommons}
            translation={translation}
          />
        )}
        {recommendedPosts.length > 0 && (
          <RecommendedColumns posts={recommendedPosts} variant="next" />
        )}
        <div className="mt-10" />
        {post.frontmatter.showComments && (
          config.twikooEnvId !== null && config.twikooEnvId.length > 0
            ? (
                <TwikooComments environmentId={config.twikooEnvId} />
              )
            : config.disqusShortname !== null && config.disqusShortname.length > 0
              ? (
                  <DisqusComments disqusShortname={config.disqusShortname} />
                )
              : null
        )}

      </div>
    </article>
  )
}

export default ArticlePage
