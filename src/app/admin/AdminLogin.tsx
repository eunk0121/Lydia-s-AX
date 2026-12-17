'use client'

import type { FormEvent } from 'react'
import { useState } from 'react'
import { actionResponse, adminRequest, buttonClass, inputClass, message } from './request'

export function AdminLogin() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await adminRequest('login', actionResponse, { password: form.get('password') })
      window.location.replace('/admin')
    }
    catch (error) {
      setError(message(error))
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto my-auto w-full max-w-sm px-6 py-12">
      <form method="post" action="/api/admin/login" onSubmit={event => void submit(event)} className="space-y-4">
        <h1 className="text-2xl font-semibold">블로그 관리</h1>
        <label className="block space-y-2">
          <span className="text-sm font-medium">관리자 비밀번호</span>
          <input className={inputClass} type="password" name="password" autoComplete="current-password" required maxLength={1024} />
        </label>
        <button className={buttonClass} type="submit" disabled={busy}>로그인</button>
        {error && <p className="text-sm" role="alert">{error}</p>}
      </form>
    </main>
  )
}
