import { Buffer } from 'node:buffer'
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import process from 'node:process'

export const adminCookie = 'lydia-admin'
const sessionSeconds = 8 * 60 * 60

function credentials() {
  const password = process.env.ADMIN_PASSWORD
  const secret = process.env.ADMIN_SESSION_SECRET
  return password != null && password.length > 0 && secret != null && Buffer.byteLength(secret) >= 32 ? { password, secret } : null
}

function digest(value: string) {
  return createHash('sha256').update(value).digest()
}

export function validAdminPassword(value: string) {
  const config = credentials()
  return Boolean(config && timingSafeEqual(digest(value), digest(config.password)))
}

function sign(payload: string, secret: string) {
  return createHmac('sha256', secret).update(payload).digest()
}

export function issueAdminSession() {
  const config = credentials()
  if (!config) {
    return null
  }

  const expires = Math.floor(Date.now() / 1000) + sessionSeconds
  const payload = `${expires}.${randomUUID()}`
  return `${payload}.${sign(payload, config.secret).toString('base64url')}`
}

export function validAdminSession(token?: string) {
  const config = credentials()
  const match = /^(\d{10,12})\.([\da-f-]{36})\.([\w-]{43})$/.exec(token ?? '')
  if (!config || !match) {
    return false
  }

  const [, expires, nonce, signature] = match
  const actual = Buffer.from(signature, 'base64url')
  return Number(expires) > Math.floor(Date.now() / 1000)
    && actual.length === 32
    && timingSafeEqual(actual, sign(`${expires}.${nonce}`, config.secret))
}

export const adminCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: sessionSeconds,
} as const

const loginAttempts = new Map<string, { count: number, expires: number }>()
const loginWindow = 60_000
const loginLimit = 5

export function takeLoginAttempt(client: string) {
  const now = Date.now()
  const current = loginAttempts.get(client)
  if (current && current.expires > now) {
    if (current.count >= loginLimit) {
      return false
    }
    current.count += 1
    return true
  }

  if (loginAttempts.size >= 1024) {
    for (const [key, attempt] of loginAttempts) {
      if (attempt.expires <= now) {
        loginAttempts.delete(key)
      }
    }
    if (loginAttempts.size >= 1024) {
      return false
    }
  }

  loginAttempts.set(client, { count: 1, expires: now + loginWindow })
  return true
}

export function clearLoginAttempts(client: string) {
  loginAttempts.delete(client)
}
