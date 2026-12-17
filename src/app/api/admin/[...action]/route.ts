import type { NextRequest } from 'next/server'
import { setTimeout } from 'node:timers/promises'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { draftId, enqueueDraft, FlogUnavailable, getDraftById, getDrafts } from '@/services/admin/flog'
import { isLocalAdminRequest } from '@/services/admin/local'
import { formatFlogDraftAsPost } from '@/services/admin/postFormat'
import {
  getPublishStatus,
  PublishAuthError,
  PublishConfigError,
  PublishConflictError,
  publishMarkdownPost,
  PublishUpstreamError,
} from '@/services/admin/publish'
import { adminCookie, adminCookieOptions, clearLoginAttempts, issueAdminSession, takeLoginAttempt, validAdminPassword, validAdminSession } from '@/services/admin/session'
import { validateSlug } from '@/services/admin/slug'
import { getConfig } from '@/services/config'

const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
}

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: privateHeaders })
}

function unauthorized() {
  return json({ error: '로그인이 필요합니다.' }, 401)
}

function unavailable() {
  return json({ error: '요청한 경로가 없습니다.' }, 404)
}

function isAuthenticated(request: NextRequest) {
  return validAdminSession(request.cookies.get(adminCookie)?.value)
}

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  return host !== null && origin === `${request.nextUrl.protocol}//${host}`
}

async function readInput(request: NextRequest): Promise<unknown> {
  const reader = request.body?.getReader()
  if (!reader || request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return null
  }

  try {
    const decoder = new TextDecoder()
    let size = 0
    let input = ''
    while (true) {
      const { value, done } = await reader.read()
      if (done) {
        return JSON.parse(input + decoder.decode())
      }
      size += value.byteLength
      if (size > 8192) {
        await reader.cancel()
        return null
      }
      input += decoder.decode(value, { stream: true })
    }
  }
  catch {
    return null
  }
  finally {
    reader.releaseLock()
  }
}

const loginInput = z.object({ password: z.string().min(1).max(1024) })
const draftInput = z.object({ topic: z.string().trim().min(1).max(160), notes: z.string().trim().max(1780) })
const publishInput = z.object({
  draftId: z.string().regex(draftId),
  slug: z.string(),
  title: z.string().trim().min(1).max(100),
  category: z.string().trim().max(120).nullish(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  overwrite: z.boolean().optional(),
})

async function login(request: NextRequest) {
  if (!takeLoginAttempt()) {
    return json({ error: '잠시 후에 다시 시도해 주세요.' }, 429)
  }

  const input = loginInput.safeParse(await readInput(request))
  if (!input.success || !validAdminPassword(input.data.password)) {
    await setTimeout(600)
    return json({ error: '로그인할 수 없습니다. 비밀번호와 서버 설정을 확인해 주세요.' }, 401)
  }

  const token = issueAdminSession()
  if (token === null) {
    return unauthorized()
  }

  clearLoginAttempts()
  const response = json({ ok: true })
  response.cookies.set(adminCookie, token, adminCookieOptions)
  return response
}

function flogError(error: unknown) {
  return error instanceof FlogUnavailable
    ? json({ error: 'FLOG 연결이 설정되지 않았습니다.' }, 503)
    : json({ error: 'FLOG 요청을 처리할 수 없습니다. 연결 상태를 확인해 주세요.' }, 502)
}

function publishError(error: unknown) {
  if (error instanceof PublishConfigError) {
    return json({ error: error.message, code: error.code }, 503)
  }
  if (error instanceof PublishConflictError) {
    return json({ error: error.message, code: error.code, path: error.path }, 409)
  }
  if (error instanceof PublishAuthError || error instanceof PublishUpstreamError) {
    return json({ error: error.message, code: error.code }, 502)
  }
  return json({ error: '블로그 발행 중 오류가 발생했습니다.' }, 502)
}

async function publishDraft(request: NextRequest) {
  const input = publishInput.safeParse(await readInput(request))
  if (!input.success) {
    return json({ error: '발행 입력값(초안, 제목, 태그)을 확인해 주세요.', code: 'INVALID_INPUT' }, 400)
  }

  const slugCheck = validateSlug(input.data.slug)
  if (!slugCheck.ok) {
    return json({ error: slugCheck.error, code: 'INVALID_SLUG' }, 400)
  }

  let draft: Awaited<ReturnType<typeof getDraftById>>
  try {
    draft = await getDraftById(input.data.draftId)
  }
  catch (error) {
    return flogError(error)
  }

  if (draft === null) {
    return json({ error: '선택한 초안을 찾을 수 없거나 아직 작성 중입니다.', code: 'DRAFT_NOT_READY' }, 404)
  }

  const formatted = formatFlogDraftAsPost(draft, {
    slug: slugCheck.slug,
    title: input.data.title,
    category: input.data.category,
    tags: input.data.tags,
    thumbnail: getConfig().background,
  })

  try {
    const result = await publishMarkdownPost({
      slug: formatted.slug,
      markdown: formatted.markdown,
      overwrite: input.data.overwrite,
    })
    return json(result, result.overwritten ? 200 : 201)
  }
  catch (error) {
    return publishError(error)
  }
}

interface RouteContext {
  params: Promise<{ action: string[] }>
}

export async function GET(request: NextRequest, context: RouteContext) {
  if (!isLocalAdminRequest(request.headers.get('host'))) {
    return unavailable()
  }
  if (!isAuthenticated(request)) {
    return unauthorized()
  }
  const action = (await context.params).action.join('/')
  if (action === 'publish') {
    return json({ publish: getPublishStatus() })
  }
  if (action !== 'drafts') {
    return unavailable()
  }

  const id = request.nextUrl.searchParams.get('id')
  if (id !== null && !draftId.test(id)) {
    return json({ error: '유효하지 않은 초안입니다.' }, 400)
  }

  try {
    return json({ drafts: await getDrafts(id) })
  }
  catch (error) {
    return flogError(error)
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  if (!isLocalAdminRequest(request.headers.get('host'))) {
    return unavailable()
  }
  const action = (await context.params).action.join('/')
  if (action !== 'login' && !isAuthenticated(request)) {
    return unauthorized()
  }
  if (!isSameOrigin(request)) {
    return json({ error: '요청 출처가 올바르지 않습니다.' }, 403)
  }

  switch (action) {
    case 'login':
      return login(request)
    case 'logout': {
      const response = json({ ok: true })
      response.cookies.set(adminCookie, '', { ...adminCookieOptions, maxAge: 0 })
      return response
    }
    case 'drafts': {
      const input = draftInput.safeParse(await readInput(request))
      if (!input.success) {
        return json({ error: '주제와 자료의 길이를 확인해 주세요.' }, 400)
      }
      try {
        return json({ id: await enqueueDraft(input.data.topic, input.data.notes) }, 202)
      }
      catch (error) {
        return flogError(error)
      }
    }
    case 'publish':
      return publishDraft(request)
    default:
      return unavailable()
  }
}
