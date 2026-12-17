import { Document, Scalar } from 'yaml'
import { validateSlug } from './slug'

export interface FlogPublishSource {
  id: string
  title: string
  markdown: string
  category?: string | null
  tags?: string[]
  updatedAt?: number
}

export interface SuzuBlogPostInput {
  slug: string
  title: string
  markdown: string
  categories?: string[]
  category?: string | null
  tags?: string[]
  date?: Date | string
  thumbnail?: string
  showComments?: boolean
  showLicense?: boolean
  showThumbnail?: boolean
  status?: 'published' | 'unlisted' | 'draft' | 'hidden'
}

export interface FormattedSuzuBlogPost {
  slug: string
  filePath: string
  date: string
  markdown: string
}

const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/

export function formatKstDateTime(input?: Date | string): string {
  if (typeof input === 'string' && DATE_TIME_PATTERN.test(input.trim())) {
    return input.trim()
  }
  const date = input instanceof Date
    ? input
    : typeof input === 'string' && !Number.isNaN(Date.parse(input))
      ? new Date(input)
      : new Date()

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date)

  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? '00'
  const hour = get('hour') === '24' ? '00' : get('hour')
  return `${get('year')}-${get('month')}-${get('day')} ${hour}:${get('minute')}:${get('second')}`
}

export function normalizeStringList(values?: string[] | string | null): string[] {
  const rawList = Array.isArray(values)
    ? values
    : typeof values === 'string'
      ? values.split(',')
      : []

  const seen = new Set<string>()
  const normalized: string[] = []
  for (const item of rawList) {
    const cleaned = item.replace(/\s+/g, ' ').trim()
    if (cleaned.length > 0 && !seen.has(cleaned)) {
      seen.add(cleaned)
      normalized.push(cleaned)
    }
  }
  return normalized
}

function insertExcerptSeparator(body: string): string {
  const trimmed = body.trim()
  if (trimmed.length === 0 || trimmed.includes('<!--more-->')) {
    return trimmed
  }

  const separatorIndex = trimmed.indexOf('\n\n')
  if (separatorIndex === -1) {
    return trimmed
  }

  const firstBlock = trimmed.slice(0, separatorIndex).trim()
  const rest = trimmed.slice(separatorIndex + 2).trim()
  if (firstBlock.length === 0 || rest.length === 0) {
    return trimmed
  }
  if (/^(?:#{1,6}\s|>|[-*+]\s|\d+\.\s|```)/.test(firstBlock)) {
    return trimmed
  }

  return `${firstBlock}\n\n<!--more-->\n\n${rest}`
}

function serializeFrontmatter(fields: {
  title: string
  date: string
  thumbnail: string
  categories: string[]
  tags: string[]
  showComments: boolean
  showLicense: boolean
  showThumbnail: boolean
  status: 'published' | 'unlisted' | 'draft' | 'hidden'
}): string {
  const dateScalar = new Scalar(fields.date)
  dateScalar.type = Scalar.QUOTE_SINGLE

  const data: Record<string, unknown> = {
    title: fields.title,
    date: dateScalar,
    thumbnail: fields.thumbnail,
    ...(fields.categories.length > 0 ? { categories: fields.categories } : {}),
    ...(fields.tags.length > 0 ? { tags: fields.tags } : {}),
    showComments: fields.showComments,
    showLicense: fields.showLicense,
    showThumbnail: fields.showThumbnail,
    status: fields.status,
  }

  const doc = new Document(data, { schema: 'yaml-1.1' })
  return doc.toString({ lineWidth: 0 }).trimEnd()
}

export function formatSuzuBlogPost(input: SuzuBlogPostInput): FormattedSuzuBlogPost {
  const slugResult = validateSlug(input.slug)
  if (!slugResult.ok) {
    throw new Error(slugResult.error)
  }

  const title = input.title.replace(/[\r\n]+/g, ' ').trim().slice(0, 100)
  if (title.length === 0) {
    throw new Error('글 제목을 입력해 주세요.')
  }

  const body = insertExcerptSeparator(input.markdown)
  if (body.length === 0) {
    throw new Error('발행할 본문 내용이 비어 있습니다.')
  }

  const categories = input.categories !== undefined
    ? normalizeStringList(input.categories)
    : normalizeStringList(input.category)
  const tags = normalizeStringList(input.tags)
  const date = formatKstDateTime(input.date)
  const thumbnail = input.thumbnail != null && input.thumbnail.trim().length > 0
    ? input.thumbnail.trim()
    : '/images/background.jpg'

  const frontmatter = serializeFrontmatter({
    title,
    date,
    thumbnail,
    categories,
    tags,
    showComments: input.showComments ?? false,
    showLicense: input.showLicense ?? true,
    showThumbnail: input.showThumbnail ?? true,
    status: input.status ?? 'published',
  })

  return {
    slug: slugResult.slug,
    filePath: `posts/${slugResult.slug}.md`,
    date,
    markdown: `---\n${frontmatter}\n---\n\n${body}\n`,
  }
}

export function formatFlogDraftAsPost(
  draft: FlogPublishSource,
  overrides: {
    slug: string
    title?: string
    category?: string | null
    categories?: string[]
    tags?: string[]
    date?: Date | string
    thumbnail?: string
  },
): FormattedSuzuBlogPost {
  return formatSuzuBlogPost({
    slug: overrides.slug,
    title: overrides.title ?? draft.title,
    markdown: draft.markdown,
    categories: overrides.categories,
    category: overrides.category !== undefined ? overrides.category : draft.category,
    tags: overrides.tags ?? draft.tags,
    date: overrides.date,
    thumbnail: overrides.thumbnail,
  })
}
