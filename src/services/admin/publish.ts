import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import process from 'node:process'
import { z } from 'zod'
import { getConfig } from '@/services/config'
import { validateSlug } from './slug'

const DEFAULT_REPO = 'eunk0121/Lydia-s-AX'
const DEFAULT_BRANCH = 'main'
const DEFAULT_GITHUB_API_BASE = 'https://api.github.com'
const REPO_PATTERN = /^[\w.-]+\/[\w.-]+$/
const BRANCH_PATTERN = /^[\w./-]+$/

const existingContentSchema = z.object({
  sha: z.string().min(1),
})

const putContentSchema = z.object({
  content: z.object({
    path: z.string().min(1),
    html_url: z.string().optional(),
  }),
  commit: z.object({
    sha: z.string().min(1),
    html_url: z.string().optional(),
  }),
})

export interface PublishStatus {
  configured: boolean
  repo: string
  branch: string
  siteUrl: string
  dryRun: boolean
}

export interface PublishResult {
  ok: true
  slug: string
  path: string
  branch: string
  repo: string
  commitSha: string
  commitUrl: string
  fileUrl: string
  liveUrl: string
  overwritten: boolean
  dryRun: boolean
}

export class PublishConfigError extends Error {
  readonly code = 'PUBLISH_NOT_CONFIGURED' as const
}

export class PublishConflictError extends Error {
  readonly code = 'SLUG_CONFLICT' as const
  readonly path: string

  constructor(path: string, message?: string) {
    super(message ?? `같은 경로(${path})의 글이 이미 존재합니다. 슬러그를 변경하거나 덮어쓰기를 선택해 주세요.`)
    this.path = path
  }
}

export class PublishAuthError extends Error {
  readonly code = 'GITHUB_AUTH_FAILED' as const
}

export class PublishUpstreamError extends Error {
  readonly code = 'GITHUB_API_ERROR' as const
}

function nonEmptyOrDefault(raw: string | undefined, fallback: string): string {
  const trimmed = raw?.trim()
  return trimmed != null && trimmed.length > 0 ? trimmed : fallback
}

function parseRepo(raw?: string): { repo: string, owner: string, name: string } | null {
  const repo = nonEmptyOrDefault(raw, DEFAULT_REPO)
  if (!REPO_PATTERN.test(repo)) {
    return null
  }
  const [owner, name] = repo.split('/')
  if (owner === undefined || name === undefined || owner.length === 0 || name.length === 0 || owner === '.' || owner === '..' || name === '.' || name === '..') {
    return null
  }
  return { repo, owner, name }
}

function parseBranch(raw?: string): string | null {
  const branch = nonEmptyOrDefault(raw, DEFAULT_BRANCH)
  if (!BRANCH_PATTERN.test(branch) || branch.includes('..') || branch.startsWith('/') || branch.endsWith('/')) {
    return null
  }
  return branch
}

function parseApiBase(raw?: string): string | null {
  const configured = nonEmptyOrDefault(raw, DEFAULT_GITHUB_API_BASE)
  if (!URL.canParse(configured)) {
    return null
  }
  const url = new URL(configured)
  if (url.username.length > 0 || url.password.length > 0 || url.pathname !== '/' || url.search.length > 0 || url.hash.length > 0) {
    return null
  }
  if (url.origin === DEFAULT_GITHUB_API_BASE) {
    return url.origin
  }
  if (url.protocol === 'http:' && ['127.0.0.1', '[::1]'].includes(url.hostname)) {
    return url.origin
  }
  return null
}

function resolveSiteUrl(override?: string): string {
  const raw = nonEmptyOrDefault(override, getConfig().siteUrl)
  return raw.replace(/\/+$/, '')
}

export function getPublishStatus(env: NodeJS.ProcessEnv = process.env, siteUrlOverride?: string): PublishStatus {
  const repoInfo = parseRepo(env.GITHUB_PUBLISH_REPO)
  const branch = parseBranch(env.GITHUB_PUBLISH_BRANCH)
  const apiBase = parseApiBase(env.GITHUB_PUBLISH_API_BASE)
  const token = env.GITHUB_PUBLISH_TOKEN?.trim() ?? ''
  const dryRun = env.BLOG_PUBLISH_DRY_RUN === 'true'
  return {
    configured: token.length > 0 && repoInfo !== null && branch !== null && apiBase !== null,
    repo: repoInfo?.repo ?? DEFAULT_REPO,
    branch: branch ?? DEFAULT_BRANCH,
    siteUrl: resolveSiteUrl(siteUrlOverride),
    dryRun,
  }
}

export interface PublishMarkdownParams {
  slug: string
  markdown: string
  overwrite?: boolean
}

export interface PublishDependencies {
  fetchImpl?: typeof fetch
  env?: NodeJS.ProcessEnv
  siteUrl?: string
}

export async function publishMarkdownPost(
  params: PublishMarkdownParams,
  deps: PublishDependencies = {},
): Promise<PublishResult> {
  const slugCheck = validateSlug(params.slug)
  if (!slugCheck.ok) {
    throw new Error(slugCheck.error)
  }

  const env = deps.env ?? process.env
  const fetchImpl = deps.fetchImpl ?? fetch
  const slug = slugCheck.slug
  const filePath = `posts/${slug}.md`
  const siteUrl = resolveSiteUrl(deps.siteUrl)
  const liveUrl = `${siteUrl}/${slug}`
  const dryRun = env.BLOG_PUBLISH_DRY_RUN === 'true'

  const repoInfo = parseRepo(env.GITHUB_PUBLISH_REPO)
  if (!repoInfo) {
    throw new PublishConfigError('GITHUB_PUBLISH_REPO 설정이 올바르지 않습니다. (예: eunk0121/Lydia-s-AX)')
  }

  const branch = parseBranch(env.GITHUB_PUBLISH_BRANCH)
  if (branch === null) {
    throw new PublishConfigError('GITHUB_PUBLISH_BRANCH 설정이 올바르지 않습니다.')
  }

  if (dryRun) {
    const hash = createHash('sha256').update(params.markdown, 'utf8').digest('hex').slice(0, 12)
    return {
      ok: true,
      slug,
      path: filePath,
      branch,
      repo: repoInfo.repo,
      commitSha: `dryrun-${hash}`,
      commitUrl: `https://github.com/${repoInfo.repo}/commits/${encodeURIComponent(branch)}`,
      fileUrl: `https://github.com/${repoInfo.repo}/blob/${encodeURIComponent(branch)}/${filePath}`,
      liveUrl,
      overwritten: Boolean(params.overwrite),
      dryRun: true,
    }
  }

  const token = env.GITHUB_PUBLISH_TOKEN?.trim() ?? ''
  if (token.length === 0) {
    throw new PublishConfigError('GitHub 발행 토큰(GITHUB_PUBLISH_TOKEN)이 설정되지 않았습니다. .env.local을 확인해 주세요.')
  }

  const apiBase = parseApiBase(env.GITHUB_PUBLISH_API_BASE)
  if (apiBase === null) {
    throw new PublishConfigError('GITHUB_PUBLISH_API_BASE 설정이 올바르지 않습니다.')
  }

  const headers = {
    'Accept': 'application/vnd.github+json',
    'Authorization': `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'Lydia-s-AX-Admin-Publisher',
  }

  const contentsPath = `/repos/${encodeURIComponent(repoInfo.owner)}/${encodeURIComponent(repoInfo.name)}/contents/posts/${encodeURIComponent(`${slug}.md`)}`
  const checkUrl = new URL(contentsPath, apiBase)
  checkUrl.searchParams.set('ref', branch)

  let existingSha: string | undefined
  let checkResponse: Response
  try {
    checkResponse = await fetchImpl(checkUrl, {
      method: 'GET',
      headers,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    })
  }
  catch {
    throw new PublishUpstreamError('GitHub API에 연결하지 못했습니다. 네트워크 상태를 확인해 주세요.')
  }

  if (checkResponse.status === 200) {
    const parsedExisting = existingContentSchema.safeParse(await checkResponse.json().catch(() => null))
    if (!parsedExisting.success) {
      throw new PublishUpstreamError('GitHub에서 기존 파일 정보를 읽지 못했습니다.')
    }
    if (!params.overwrite) {
      throw new PublishConflictError(filePath)
    }
    existingSha = parsedExisting.data.sha
  }
  else if (checkResponse.status === 401 || checkResponse.status === 403) {
    throw new PublishAuthError('GitHub 발행 토큰 권한이 없거나 만료되었습니다. GITHUB_PUBLISH_TOKEN을 확인해 주세요.')
  }
  else if (checkResponse.status !== 404) {
    throw new PublishUpstreamError(`GitHub 저장소 조회에 실패했습니다. (HTTP ${checkResponse.status})`)
  }

  const commitMessage = existingSha !== undefined
    ? `content(posts): update ${slug}`
    : `content(posts): publish ${slug}`

  const putUrl = new URL(contentsPath, apiBase)
  let putResponse: Response
  try {
    putResponse = await fetchImpl(putUrl, {
      method: 'PUT',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: commitMessage,
        content: Buffer.from(params.markdown, 'utf8').toString('base64'),
        branch,
        ...(existingSha !== undefined && { sha: existingSha }),
      }),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    })
  }
  catch {
    throw new PublishUpstreamError('GitHub 발행 요청 중 네트워크 오류가 발생했습니다.')
  }

  if (putResponse.status === 409 || putResponse.status === 422) {
    throw new PublishConflictError(filePath)
  }
  if (putResponse.status === 401 || putResponse.status === 403) {
    throw new PublishAuthError('GitHub 저장소에 쓰기 권한이 없습니다. GITHUB_PUBLISH_TOKEN의 Contents 권한을 확인해 주세요.')
  }
  if (!putResponse.ok) {
    throw new PublishUpstreamError(`GitHub 커밋 생성에 실패했습니다. (HTTP ${putResponse.status})`)
  }

  const parsedPut = putContentSchema.safeParse(await putResponse.json().catch(() => null))
  if (!parsedPut.success) {
    throw new PublishUpstreamError('GitHub 발행 응답 형식이 올바르지 않습니다.')
  }

  return {
    ok: true,
    slug,
    path: parsedPut.data.content.path,
    branch,
    repo: repoInfo.repo,
    commitSha: parsedPut.data.commit.sha,
    commitUrl: parsedPut.data.commit.html_url ?? `https://github.com/${repoInfo.repo}/commit/${parsedPut.data.commit.sha}`,
    fileUrl: parsedPut.data.content.html_url ?? `https://github.com/${repoInfo.repo}/blob/${encodeURIComponent(branch)}/${filePath}`,
    liveUrl,
    overwritten: existingSha !== undefined,
    dryRun: false,
  }
}
