import { Buffer } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import process from 'node:process'
import { z } from 'zod'

export const draftId = /^lydia-ax-[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/

const block = z.object({
  type: z.string(),
  text: z.string().nullish(),
  items: z.array(z.string()).optional(),
  alt: z.string().nullish(),
  caption: z.string().nullish(),
  visual: z.object({
    title: z.string().nullish(),
    caption: z.string().nullish(),
    source: z.string().nullish(),
    unit: z.string().nullish(),
    rows: z.array(z.object({
      label: z.string(),
      detail: z.string().nullish(),
      value: z.number().nullish(),
    })).optional(),
  }).nullish(),
})
const postSchema = z.object({
  title: z.string(),
  category: z.string().nullish(),
  lede: z.string().nullish(),
  callout: z.string().nullish(),
  tags: z.array(z.string()).optional(),
  sections: z.array(z.object({
    heading: z.string(),
    level: z.number(),
    blocks: z.array(block),
  })),
})
const storeSchema = z.object({ items: z.object({ 'sb-projects': z.string().optional() }) })
const queueSchema = z.object({ jobs: z.record(z.string(), z.object({ state: z.string() })) })
const projectsSchema = z.array(z.unknown())
const projectSchema = z.object({
  id: z.string().regex(draftId),
  kind: z.literal('blog'),
  name: z.string(),
  updatedAt: z.number(),
  blog: z.unknown().optional(),
})

export class FlogUnavailable extends Error {}

function studioConfig() {
  const configured = process.env.FLOG_STUDIO_URL
  const password = process.env.FLOG_STUDIO_PASSWORD
  const url = URL.canParse(configured ?? '') ? new URL(configured ?? '') : null
  const loopback = url && ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname)
  if (!url || url.username || url.password || url.pathname !== '/' || url.search || url.hash
    || (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:')) || (!loopback && (password?.length ?? 0) === 0)) {
    throw new FlogUnavailable()
  }
  return { origin: url.origin, password }
}

async function flogFetch(path: string, method = 'GET', data?: unknown): Promise<unknown> {
  const { origin, password } = studioConfig()
  const response = await fetch(new URL(path, origin), {
    method,
    headers: {
      Accept: 'application/json',
      ...(password != null && { Authorization: `Basic ${Buffer.from(`lydia:${password}`).toString('base64')}` }),
      ...(data !== undefined && { 'Content-Type': 'application/json', 'Origin': origin }),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) {
    throw new Error('FLOG request failed')
  }
  return response.json()
}

export async function enqueueDraft(topic: string, notes: string) {
  const id = `lydia-ax-${randomUUID()}`
  const project = { id, kind: 'blog', name: topic, updatedAt: Date.now() }
  await flogFetch('/api/studio-store', 'PUT', {
    items: { 'sb-projects': JSON.stringify([project]) },
  })
  await flogFetch('/api/studio-blog', 'POST', {
    projectId: id,
    prompt: [`주제: ${topic}`, notes && `자료 및 요청: ${notes}`].filter(Boolean).join('\n\n'),
  })
  return id
}

function previewMarkdown(post: z.infer<typeof postSchema>) {
  const lines = [post.lede, (post.callout?.length ?? 0) > 0 && `> ${post.callout}`]
  for (const section of post.sections) {
    lines.push(`${section.level === 3 ? '###' : '##'} ${section.heading}`)
    for (const item of section.blocks) {
      switch (item.type) {
        case 'bullets':
          lines.push(item.items?.map(text => `- ${text}`).join('\n'))
          break
        case 'visual':
          lines.push(
            (item.visual?.title?.length ?? 0) > 0 && `**${item.visual?.title}**`,
            item.visual?.rows?.map(row =>
              `- ${[row.label, row.detail, row.value == null ? '' : `${row.value}${item.visual?.unit ?? ''}`].filter(Boolean).join(' · ')}`,
            ).join('\n'),
            item.visual?.caption,
            item.visual?.source,
          )
          break
        case 'image':
          lines.push((item.alt?.length ?? 0) > 0 && `> 이미지 제안 — ${item.alt}`, item.caption)
          break
        default:
          lines.push(item.text)
      }
    }
  }
  return lines.filter(Boolean).join('\n\n')
}

export async function getDrafts(selected: string | null) {
  // FLOG has a shared store. Only this integration's blog projects reach the browser.
  const [store, queue] = await Promise.all([flogFetch('/api/studio-store'), flogFetch('/api/studio-blog')])
  const source = projectsSchema.parse(JSON.parse(storeSchema.parse(store).items['sb-projects'] ?? '[]'))
  const jobs = queueSchema.parse(queue).jobs
  const drafts = source.flatMap((item) => {
    const result = projectSchema.safeParse(item)
    if (!result.success) {
      return []
    }
    const project = result.data
    const post = postSchema.safeParse(project.blog)
    const queued = jobs[project.id]?.state
    const status = queued === 'running' || queued === 'waiting' ? queued : post.success ? 'ready' : 'failed'
    return [{
      id: project.id,
      title: post.data?.title ?? project.name,
      status,
      updatedAt: project.updatedAt,
      ...(project.id === selected && post.success && {
        category: post.data.category,
        tags: post.data.tags,
        markdown: previewMarkdown(post.data),
      }),
    }]
  })
  return drafts.sort((a, b) => b.updatedAt - a.updatedAt)
}
