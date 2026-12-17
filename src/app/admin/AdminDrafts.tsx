'use client'

import type { FormEvent } from 'react'
import type { PublishStatus } from '@/services/admin/publish'
import { useEffect, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { z } from 'zod'

import { AdminPublishPanel } from './AdminPublishPanel'
import { actionResponse, adminRequest, buttonClass, inputClass, message } from './request'

const draftSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(['waiting', 'running', 'ready', 'failed']),
  updatedAt: z.number().optional(),
  category: z.string().nullish(),
  tags: z.array(z.string()).optional(),
  markdown: z.string().optional(),
})
const listResponse = z.object({ drafts: z.array(draftSchema) })
const createResponse = z.object({ id: z.string() })

const stateLabels = { waiting: '대기 중', running: '작성 중', ready: '검토 가능', failed: '생성 실패' }

interface AdminDraftsProps {
  publishStatus: PublishStatus
}

export function AdminDrafts({ publishStatus }: AdminDraftsProps) {
  const [drafts, setDrafts] = useState<z.infer<typeof draftSchema>[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    let timer: ReturnType<typeof setTimeout>
    async function load() {
      try {
        const data = await adminRequest(selected !== null ? `drafts?id=${encodeURIComponent(selected)}` : 'drafts', listResponse)
        if (active) {
          setDrafts(data.drafts)
          setLoadError('')
          if (data.drafts.some(draft => draft.status === 'running' || draft.status === 'waiting')) {
            timer = setTimeout(() => void load(), 2500)
          }
        }
      }
      catch (error) {
        if (active) {
          setLoadError(message(error))
        }
      }
    }
    void load()
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [selected, revision])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setBusy(true)
    setError('')
    try {
      const result = await adminRequest('drafts', createResponse, {
        topic: fields.get('topic'),
        notes: fields.get('notes'),
      })
      setSelected(result.id)
      setRevision(previous => previous + 1)
      form.reset()
    }
    catch (error) {
      setError(message(error))
    }
    finally {
      setBusy(false)
    }
  }

  async function logout() {
    try {
      await adminRequest('logout', actionResponse, {})
      window.location.replace('/admin')
    }
    catch (error) {
      setError(message(error))
    }
  }

  const preview = drafts.find(draft => draft.id === selected)
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between gap-4 border-b border-current/15 pb-5">
        <h1 className="text-2xl font-semibold">블로그 관리</h1>
        <button type="button" className="text-sm underline underline-offset-4" onClick={() => void logout()}>로그아웃</button>
      </header>

      <div className="grid items-start gap-8 md:grid-cols-[minmax(14rem,1fr)_2fr]">
        <div className="space-y-8">
          <form method="post" action="/api/admin/drafts" onSubmit={event => void submit(event)} className="space-y-4">
            <h2 className="text-lg font-semibold">FLOG 초안 생성</h2>
            <label className="block space-y-2">
              <span className="text-sm font-medium">글 주제</span>
              <input className={inputClass} name="topic" required maxLength={160} />
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-medium">참고 자료와 요청 사항</span>
              <textarea className={inputClass} name="notes" rows={5} maxLength={1780} />
            </label>
            <button className={buttonClass} type="submit" disabled={busy}>{busy ? '요청 중…' : '초안 생성'}</button>
            {error && <p className="text-sm" role="alert">{error}</p>}
          </form>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">비공개 초안</h2>
            {loadError
              ? (
                  <div className="space-y-2 text-sm" role="alert">
                    <p>{loadError}</p>
                    <button type="button" className="underline underline-offset-4" onClick={() => setRevision(value => value + 1)}>다시 시도</button>
                  </div>
                )
              : (
                  <ul className="divide-y divide-current/15 border-y border-current/15">
                    {drafts.map(draft => (
                      <li key={draft.id}>
                        <button
                          type="button"
                          aria-pressed={selected === draft.id}
                          className="w-full space-y-1 px-2 py-3 text-left text-sm hover:bg-neutral-500/10 aria-pressed:bg-neutral-500/15"
                          onClick={() => setSelected(draft.id)}
                        >
                          <span className="block font-medium">{draft.title}</span>
                          <span className="block text-xs opacity-75">{stateLabels[draft.status]}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
          </section>
        </div>

        <section className="min-w-0 rounded-lg border border-current/15 p-5 sm:p-7" aria-live="polite">
          {preview
            ? (
                <>
                  {preview.category != null && <p className="mb-2 text-sm opacity-75">{preview.category}</p>}
                  <h2 className="mb-4 text-2xl font-semibold">{preview.title}</h2>
                  {preview.markdown === undefined
                    ? <p>{stateLabels[preview.status]}</p>
                    : (
                        <>
                          {preview.status === 'ready' && (
                            <AdminPublishPanel
                              key={preview.id}
                              draft={preview}
                              publishStatus={publishStatus}
                            />
                          )}
                          <div className="post-content">
                            <Markdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={['img']} unwrapDisallowed>
                              {preview.markdown}
                            </Markdown>
                            {preview.tags !== undefined && preview.tags.length > 0 ? <p>{preview.tags.join(' · ')}</p> : null}
                          </div>
                        </>
                      )}
                </>
              )
            : <p className="text-sm opacity-75">초안을 선택하면 여기에 표시됩니다.</p>}
        </section>
      </div>
    </main>
  )
}
