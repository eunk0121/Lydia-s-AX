import { access, link, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const postsDirectory = fileURLToPath(new URL('../posts/', import.meta.url))
const [source, name, ...extra] = process.argv.slice(2)

async function main() {
  if (!source || !name || extra.length || name.length > 72 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name)) {
    throw new Error('Usage: pnpm draft:import <FLOG export.md> <lowercase-slug>')
  }

  const markdown = (await readFile(source, 'utf8')).replaceAll('\r\n', '\n').trim()
  // FLOG starts its Markdown export with the title and an optional category quote.
  const heading = /^# ([^\n]+)(?:\n|$)/.exec(markdown)
  const title = heading?.[1].trim()
  if (!heading || !title) {
    throw new Error('The FLOG Markdown export must start with a level-one heading.')
  }

  const content = markdown.slice(heading[0].length).trimStart()
  const categoryLine = /^> ([^\n]+)\n(?:[\t ]*\n)+/.exec(content)
  const body = (categoryLine ? content.slice(categoryLine[0].length) : content).trim()
  if (!body) {
    throw new Error('The FLOG Markdown export has no article body.')
  }

  const frontmatter = [
    '---',
    `title: ${JSON.stringify(title)}`,
    ...(categoryLine ? [`categories: [${JSON.stringify(categoryLine[1].trim())}]`] : []),
    'status: draft',
    'showComments: false',
    'showThumbnail: false',
    '---',
  ].join('\n')

  const slug = `flog-${name}`
  const fileName = `${slug}.md`
  const publicPostExists = await access(path.join(postsDirectory, fileName)).then(() => true, (error) => {
    if (error.code === 'ENOENT') {
      return false
    }
    throw error
  })
  if (publicPostExists) {
    throw new Error(`A blog post already uses ${slug}. Choose a different slug.`)
  }

  const draftsDirectory = path.join(postsDirectory, '_drafts')
  await mkdir(draftsDirectory, { recursive: true, mode: 0o700 })
  const tempDirectory = await mkdtemp(path.join(draftsDirectory, '.import-'))
  const tempFile = path.join(tempDirectory, fileName)
  try {
    await writeFile(tempFile, `${frontmatter}\n\n${body}\n`, { mode: 0o600 })
    await link(tempFile, path.join(draftsDirectory, fileName))
  }
  catch (error) {
    if (error.code === 'EEXIST') {
      throw new Error(`Draft ${slug} already exists. Choose a different slug or edit the existing draft.`)
    }
    throw error
  }
  finally {
    await rm(tempDirectory, { recursive: true, force: true })
  }

  console.log(`Saved posts/_drafts/${fileName}. Preview at /${slug} in the local dev server.`)
}

try {
  await main()
}
catch (error) {
  const message = error.code ? `Could not import the draft (${error.code}). Check file access and try again.` : error.message
  console.error(message)
  process.exitCode = 1
}
