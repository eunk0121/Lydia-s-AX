'use server'

import { promises as fsPromise } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

import getPostFromFile from '@/services/content/getPostFromFile'
import { canUsePost, resolveStatus } from './postVisibility'

const postsDirectory = path.join(process.cwd(), 'posts')
const localDraftDirectory = path.join(postsDirectory, '_drafts')
const localDraftSlug = /^flog-[a-z0-9]+(?:-[a-z0-9]+)*$/

async function readLocalDrafts(): Promise<string[]> {
  try {
    return await fsPromise.readdir(localDraftDirectory)
  }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return []
    }
    throw error
  }
}

const getAllPosts = async (usage: PostUsage = 'list'): Promise<PostListData[]> => {
  const fileNames = await fsPromise.readdir(postsDirectory)
  const markdownFiles = fileNames.filter(fileName => fileName.endsWith('.md'))

  const allPosts = await Promise.all(
    markdownFiles.map(async (fileName) => {
      const { slug, postAbstract, frontmatter, lastModified, contentRaw } = getPostFromFile(
        path.join(postsDirectory, fileName),
        fileName.replace(/\.md$/, ''),
        false,
      )
      return { slug, postAbstract, frontmatter, lastModified, contentRaw }
    }),
  )

  const filtered = allPosts.filter((post) => {
    const status = resolveStatus(post.frontmatter.status)
    return canUsePost(status, usage)
  })

  if (process.env.NODE_ENV === 'development' && usage === 'page') {
    for (const fileName of await readLocalDrafts()) {
      const slug = fileName.slice(0, -3)
      if (fileName.endsWith('.md') && localDraftSlug.test(slug) && !markdownFiles.includes(fileName)) {
        const draft = getPostFromFile(path.join(localDraftDirectory, fileName), slug, false)
        if (draft.frontmatter.status === 'draft') {
          filtered.push(draft)
        }
      }
    }
  }

  return filtered.sort(
    (a, b) => new Date(b.frontmatter.date).getTime() - new Date(a.frontmatter.date).getTime(),
  )
}

const getPostData = async (slug: string): Promise<FullPostData | null> => {
  const filePath
    = slug.toLowerCase() === 'about' || slug.toLowerCase() === 'friends'
      ? path.join(postsDirectory, '_pages', `${slug}.md`)
      : path.join(postsDirectory, `${slug}.md`)

  // check file existence
  try {
    await fsPromise.access(filePath)
  }
  catch {
    if (process.env.NODE_ENV === 'development' && localDraftSlug.test(slug)) {
      const draftPath = path.join(localDraftDirectory, `${slug}.md`)
      try {
        await fsPromise.access(draftPath)
      }
      catch {
        return null
      }
      const draft = getPostFromFile(draftPath, slug)
      if (draft.frontmatter.status === 'draft') {
        return draft
      }
    }
    return null
  }

  return getPostFromFile(filePath, slug)
}

export { getAllPosts, getPostData }
