'use client'

import type { PublishStatus } from '@/services/admin/publish'
import { useState } from 'react'
import { z } from 'zod'
import { MAX_SLUG_LENGTH, suggestSlug, validateSlug } from '@/services/admin/slug'
import { adminRequest, AdminRequestError, buttonClass, inputClass, message } from './request'

const publishResponseSchema = z.object({
  ok: z.literal(true),
  slug: z.string(),
  path: z.string(),
  branch: z.string(),
  repo: z.string(),
  commitSha: z.string(),
  commitUrl: z.string(),
  fileUrl: z.string(),
  liveUrl: z.string(),
  overwritten: z.boolean(),
  dryRun: z.boolean(),
})

type PublishResponse = z.infer<typeof publishResponseSchema>

interface AdminPublishPanelProps {
  draft: {
    id: string
    title: string
    category?: string | null
    tags?: string[]
    updatedAt?: number
  }
  publishStatus: PublishStatus
}

function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const part of raw.split(',')) {
    const cleaned = part.replace(/\s+/g, ' ').trim()
    if (cleaned.length > 0 && !seen.has(cleaned)) {
      seen.add(cleaned)
      result.push(cleaned)
    }
  }
  return result
}

export function AdminPublishPanel({ draft, publishStatus }: AdminPublishPanelProps) {
  const [slug, setSlug] = useState(() => suggestSlug(draft.title, draft.updatedAt, draft.id))
  const [title, setTitle] = useState(() => draft.title.slice(0, 100))
  const [category, setCategory] = useState(() => draft.category ?? '')
  const [tagsText, setTagsText] = useState(() => (draft.tags ?? []).join(', '))
  const [confirming, setConfirming] = useState(false)
  const [conflictSlug, setConflictSlug] = useState<string | null>(null)
  const [overwrite, setOverwrite] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<PublishResponse | null>(null)

  const slugCheck = validateSlug(slug)
  const normalizedTitle = title.trim()
  const canPublish = publishStatus.configured || publishStatus.dryRun
  const isFormValid = slugCheck.ok && normalizedTitle.length > 0
  const showConflictOption = conflictSlug !== null && conflictSlug === slug.trim()

  function resetConfirmation() {
    setConfirming(false)
    setError('')
  }

  function handleSlugChange(value: string) {
    setSlug(value)
    setConfirming(false)
    setError('')
    setResult(null)
    if (conflictSlug !== null && conflictSlug !== value.trim()) {
      setConflictSlug(null)
      setOverwrite(false)
    }
  }

  function requestConfirmation() {
    setError('')
    if (!canPublish) {
      setError('GitHub 발행 토큰(GITHUB_PUBLISH_TOKEN)이 설정되지 않았습니다. .env.local을 확인해 주세요.')
      return
    }
    if (!slugCheck.ok) {
      setError(slugCheck.error)
      return
    }
    if (normalizedTitle.length === 0) {
      setError('발행할 글 제목을 입력해 주세요.')
      return
    }
    setConfirming(true)
  }

  async function executePublish() {
    if (!slugCheck.ok || normalizedTitle.length === 0) {
      return
    }
    setBusy(true)
    setError('')
    try {
      const response = await adminRequest('publish', publishResponseSchema, {
        draftId: draft.id,
        slug: slugCheck.slug,
        title: normalizedTitle,
        category: category.trim() || null,
        tags: parseTagsInput(tagsText),
        overwrite: showConflictOption && overwrite,
      })
      setResult(response)
      setConfirming(false)
      setConflictSlug(null)
      setOverwrite(false)
    }
    catch (err) {
      setConfirming(false)
      if (err instanceof AdminRequestError && err.status === 409) {
        setConflictSlug(slugCheck.slug)
      }
      setError(message(err))
    }
    finally {
      setBusy(false)
    }
  }

  const previewSlug = slugCheck.ok ? slugCheck.slug : (slug.trim() || '<slug>')
  const previewUrl = `${publishStatus.siteUrl}/${previewSlug}`

  return (
    <div className="mb-6 space-y-4 rounded-lg border border-current/20 bg-neutral-500/5 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">블로그에 발행</h3>
        <div className="flex flex-wrap items-center gap-2 text-xs opacity-75">
          <span>
            {publishStatus.repo}
            {' · '}
            {publishStatus.branch}
          </span>
          {publishStatus.dryRun && (
            <span className="rounded border border-current/30 px-1.5 py-0.5 font-medium">
              드라이런 모드
            </span>
          )}
        </div>
      </div>

      {!canPublish && (
        <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed" role="status">
          <p className="font-medium">GitHub 발행 설정이 아직 완료되지 않았습니다.</p>
          <p className="mt-1 opacity-85">
            <code>.env.local</code>
            에
            {' '}
            <code>GITHUB_PUBLISH_TOKEN</code>
            을 추가한 뒤 로컬 서버를 다시 시작해 주세요. (
            <code>gh auth token --user eunk0121</code>
            {' '}
            또는 Contents 쓰기 권한 PAT 사용)
          </p>
        </div>
      )}

      {publishStatus.dryRun && (
        <p className="text-xs opacity-80" role="status">
          <code>BLOG_PUBLISH_DRY_RUN=true</code>
          가 켜져 있어 실제 GitHub
          {' '}
          <code>{publishStatus.branch}</code>
          {' '}
          브랜치에는 푸시하지 않습니다.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium">URL 슬러그 (slug)</span>
          <input
            className={inputClass}
            name="publishSlug"
            value={slug}
            maxLength={MAX_SLUG_LENGTH}
            placeholder="ax-workflow-guide"
            disabled={busy}
            onChange={event => handleSlugChange(event.target.value)}
          />
          <span className="block truncate text-xs opacity-75">
            경로 미리보기:
            {' '}
            <code>
              /
              {previewSlug}
            </code>
          </span>
          {!slugCheck.ok && (
            <span className="block text-xs text-red-600 dark:text-red-400">
              {slugCheck.error}
            </span>
          )}
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium">발행 제목</span>
          <input
            className={inputClass}
            name="publishTitle"
            value={title}
            maxLength={100}
            required
            disabled={busy}
            onChange={(event) => {
              setTitle(event.target.value)
              resetConfirmation()
            }}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium">카테고리 (쉼표 구분)</span>
          <input
            className={inputClass}
            name="publishCategory"
            value={category}
            maxLength={120}
            placeholder="AX, 에세이"
            disabled={busy}
            onChange={(event) => {
              setCategory(event.target.value)
              resetConfirmation()
            }}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium">태그 (쉼표 구분)</span>
          <input
            className={inputClass}
            name="publishTags"
            value={tagsText}
            maxLength={300}
            placeholder="AX, AI 워크플로우, PM"
            disabled={busy}
            onChange={(event) => {
              setTagsText(event.target.value)
              resetConfirmation()
            }}
          />
        </label>
      </div>

      {showConflictOption && (
        <label className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={overwrite}
            disabled={busy}
            onChange={(event) => {
              setOverwrite(event.target.checked)
              setConfirming(false)
            }}
          />
          <span>
            기존
            {' '}
            <code>
              posts/
              {conflictSlug}
              .md
            </code>
            {' '}
            파일을 덮어쓰겠습니다.
          </span>
        </label>
      )}

      {confirming
        ? (
            <div className="space-y-3 rounded-md border border-current/25 p-3 text-xs" role="region" aria-label="발행 확인">
              <p className="font-medium">
                {showConflictOption && overwrite
                  ? '기존 블로그 글을 덮어써서 발행할까요?'
                  : '이 내용으로 블로그에 발행할까요?'}
              </p>
              <dl className="space-y-1 opacity-85">
                <div>
                  <dt className="inline font-medium">저장 파일: </dt>
                  <dd className="inline">
                    <code>
                      posts/
                      {previewSlug}
                      .md
                    </code>
                    {' '}
                    (
                    {publishStatus.repo}
                    {' '}
                    ·
                    {' '}
                    {publishStatus.branch}
                    )
                  </dd>
                </div>
                <div>
                  <dt className="inline font-medium">예상 라이브 URL: </dt>
                  <dd className="inline break-all">
                    <code>{previewUrl}</code>
                  </dd>
                </div>
              </dl>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={buttonClass}
                  disabled={busy}
                  onClick={() => void executePublish()}
                >
                  {busy ? '발행 중…' : '발행 확정'}
                </button>
                <button
                  type="button"
                  className="rounded-md border border-current/25 px-3 py-2 text-sm disabled:opacity-50"
                  disabled={busy}
                  onClick={() => setConfirming(false)}
                >
                  취소
                </button>
              </div>
            </div>
          )
        : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                className={buttonClass}
                disabled={busy || !canPublish || !isFormValid}
                onClick={requestConfirmation}
              >
                {busy ? '발행 중…' : '블로그에 발행'}
              </button>
              <span className="text-xs opacity-75">
                예상 URL:
                {' '}
                <code>{previewUrl}</code>
              </span>
            </div>
          )}

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="space-y-1.5 rounded-md border border-emerald-600/35 bg-emerald-500/10 p-3 text-xs leading-relaxed" role="status">
          <p className="font-medium">
            {result.dryRun
              ? '드라이런 발행 검증이 완료되었습니다 (실제 GitHub 푸시 없음).'
              : result.overwritten
                ? '기존 글을 업데이트해 블로그에 발행했습니다.'
                : '블로그에 발행했습니다.'}
          </p>
          <p>
            파일 경로:
            {' '}
            <code>{result.path}</code>
            {' · '}
            커밋:
            {' '}
            <a href={result.commitUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
              {result.commitSha.slice(0, 7)}
            </a>
          </p>
          <p>
            라이브 예정 URL:
            {' '}
            <a href={result.liveUrl} target="_blank" rel="noreferrer" className="break-all underline underline-offset-2">
              {result.liveUrl}
            </a>
            {' '}
            (Vercel 자동 배포까지 약 1분 소요)
          </p>
        </div>
      )}
    </div>
  )
}
