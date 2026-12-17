import type { NextRequest } from 'next/server'
import process from 'node:process'
import { setTimeout } from 'node:timers/promises'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { draftId, enqueueDraft, FlogUnavailable, getDrafts } from '@/services/admin/flog'
import { adminCookie, adminCookieOptions, clearLoginAttempts, issueAdminSession, takeLoginAttempt, validAdminPassword, validAdminSession } from '@/services/admin/session'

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

function isAuthenticated(request: NextRequest) {
  return validAdminSession(request.cookies.get(adminCookie)?.value)
}

function isSameOrigin(request: NextRequest) {
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  const protocol = process.env.VERCEL === '1' ? 'https:' : request.nextUrl.protocol
  return host !== null && origin === `${protocol}//${host}`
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

async function login(request: NextRequest) {
  // Vercel supplies its own client address header. Other hosts share a local bucket.
  const client = (process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for')?.slice(0, 64) : undefined) ?? 'local'
  if (!takeLoginAttempt(client)) {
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

  clearLoginAttempts(client)
  const response = json({ ok: true })
  response.cookies.set(adminCookie, token, adminCookieOptions)
  return response
}

function flogError(error: unknown) {
  return error instanceof FlogUnavailable
    ? json({ error: 'FLOG 연결이 설정되지 않았습니다.' }, 503)
    : json({ error: 'FLOG 요청을 처리할 수 없습니다. 연결 상태를 확인해 주세요.' }, 502)
}

interface RouteContext {
  params: Promise<{ action: string[] }>
}

export async function GET(request: NextRequest, context: RouteContext) {
  if (!isAuthenticated(request)) {
    return unauthorized()
  }
  if ((await context.params).action.join('/') !== 'drafts') {
    return json({ error: '요청한 경로가 없습니다.' }, 404)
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
    default:
      return json({ error: '요청한 경로가 없습니다.' }, 404)
  }
}
