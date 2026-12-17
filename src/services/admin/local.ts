import process from 'node:process'

export function isLocalAdminRequest(host: string | null) {
  return process.env.VERCEL !== '1'
    && process.env.VERCEL_ENV === undefined
    && host !== null
    && /^(?:127\.0\.0\.1|\[::1\]|localhost)(?::\d{1,5})?$/i.test(host)
}
