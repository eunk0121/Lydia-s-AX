export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const MAX_SLUG_LENGTH = 80

export const RESERVED_SLUGS = new Set([
  'about',
  'admin',
  'api',
  'atom',
  'feed',
  'friends',
  'llms',
  'manifest',
  'posts',
  'robots',
  'rss',
  'rss2',
  'sitemap',
])

export type SlugValidationResult
  = | { ok: true, slug: string }
    | { ok: false, error: string }

export function validateSlug(raw: string): SlugValidationResult {
  const slug = raw.trim()
  if (slug.length === 0) {
    return { ok: false, error: 'URL 슬러그를 입력해 주세요.' }
  }
  if (slug.length > MAX_SLUG_LENGTH) {
    return { ok: false, error: `URL 슬러그는 ${MAX_SLUG_LENGTH}자 이하로 입력해 주세요.` }
  }
  if (slug.includes('..') || slug.includes('/') || slug.includes('\\')) {
    return { ok: false, error: '슬러그에는 경로 문자(/, \\, ..)를 사용할 수 없습니다.' }
  }
  if (!SLUG_PATTERN.test(slug)) {
    return { ok: false, error: '슬러그는 영문 소문자, 숫자, 하이픈(-)만 사용할 수 있습니다. (예: ax-workflow-guide)' }
  }
  if (RESERVED_SLUGS.has(slug)) {
    return { ok: false, error: `'${slug}'은(는) 블로그 예약 경로이므로 사용할 수 없습니다.` }
  }
  return { ok: true, slug }
}

function formatDateSegment(timestamp?: number): string {
  const date = timestamp != null && Number.isFinite(timestamp) ? new Date(timestamp) : new Date()
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const year = parts.find(part => part.type === 'year')?.value ?? '2026'
  const month = parts.find(part => part.type === 'month')?.value ?? '01'
  const day = parts.find(part => part.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

export function suggestSlug(title: string, updatedAt?: number, draftId?: string): string {
  const ascii = title
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '')

  const datePart = formatDateSegment(updatedAt)

  if (ascii.length >= 4 && !RESERVED_SLUGS.has(ascii)) {
    return ascii
  }

  if (ascii.length > 0) {
    const combined = `${datePart}-${ascii}`.slice(0, MAX_SLUG_LENGTH).replace(/-+$/g, '')
    if (SLUG_PATTERN.test(combined) && !RESERVED_SLUGS.has(combined)) {
      return combined
    }
  }

  const suffix = draftId?.replace(/[^a-z0-9]/gi, '').toLowerCase().slice(-4)
  return suffix != null && suffix.length > 0 ? `post-${datePart}-${suffix}` : `post-${datePart}`
}
