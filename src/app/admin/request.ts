import { z } from 'zod'

export const inputClass = 'w-full rounded-md border border-current/25 bg-transparent px-3 py-2 text-sm'
export const buttonClass = 'rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-neutral-100 dark:text-black'

export async function adminRequest<T>(path: string, schema: z.ZodType<T>, data?: object): Promise<T> {
  const response = await fetch(`/api/admin/${path}`, {
    method: data === undefined ? 'GET' : 'POST',
    headers: data === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
    cache: 'no-store',
  })
  const payload: unknown = await response.json()
  if (!response.ok) {
    if (response.status === 401 && path !== 'login') {
      window.location.replace('/admin')
    }
    const detail = z.object({ error: z.string() }).safeParse(payload)
    throw new Error(detail.data?.error ?? '요청을 처리하지 못했습니다.')
  }
  return schema.parse(payload)
}

export function message(error: unknown) {
  return error instanceof Error ? error.message : '요청을 처리하지 못했습니다.'
}

export const actionResponse = z.object({ ok: z.literal(true) })
