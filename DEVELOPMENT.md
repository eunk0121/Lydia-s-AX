# Development Guide

[English](./DEVELOPMENT.md) | [中文](./DEVELOPMENT_ZH.md)

This guide covers local setup, content editing, validation, and deployment for SuzuBlog.

## Prerequisites

- Node.js >= 20.9.0, prefer matching `.node-version`
- pnpm, matching `packageManager` in `package.json`

Install dependencies:

```bash
pnpm install
```

## Local Development

Start the app:

```bash
pnpm dev
```

Open:

```text
http://localhost:3000/
```

Build the production app:

```bash
pnpm run build
```

Start a built production app:

```bash
pnpm start
```

## Available Scripts

- `pnpm dev`: start the Next.js development server.
- `pnpm run build`: run `pnpm run lint:fix`, then `next build`.
- `pnpm start`: start the production Next.js server after a build.
- `pnpm lint`: run ESLint.
- `pnpm lint:fix`: run ESLint with automatic fixes.

There is no test script configured at the moment. Prefer `pnpm lint` or `pnpm run build` for documentation-adjacent changes, and add focused tests if a future change introduces test infrastructure.

## Configuration

Edit `config.yml` for site-wide settings:

- title, subtitle, description, keywords, language, and site URL
- author profile and avatar/background images
- pagination and content license defaults
- social links and RSS visibility
- Twikoo or Disqus comment integration
- custom head scripts and footer HTML

Config is validated with Zod at runtime. If a new config field is added, update both `config.yml` and `src/schemas/config.ts`.

## Content Editing

Create posts as Markdown files in `posts`:

```text
posts/my-post.md
```

Special pages live in `posts/_pages`:

```text
posts/_pages/About.md
posts/_pages/Friends.md
```

Typical post frontmatter:

```yaml
---
title: My Post
date: '2026-05-29 09:00:00'
thumbnail: /images/background.jpg
categories:
  - Notes
tags:
  - Next.js
  - Markdown
---
```

Use `<!--more-->` to control the excerpt shown in post lists. Without it, the abstract is derived from the beginning of the post content.

## Post Visibility

Post visibility is controlled by the optional `status` frontmatter field:

- `published`: visible in lists, generated pages, sitemap, RSS, and LLM files.
- `unlisted`: page can render, but it is excluded from lists and generated crawler outputs.
- `draft`: available outside production; production requires `ALLOW_DRAFTS=true`.
- `hidden`: available only outside production with `ALLOW_HIDDEN=true`.

If `status` is omitted, the post is treated as `published`.

## Review FLOG drafts locally

1. Run your authorized FLOG standalone workspace on `127.0.0.1` from its own directory. In FLOG's blog studio, start a blog draft, submit the topic and source notes, and wait for the draft to finish. FLOG uses its local Codex CLI session for generation. Use only an account authorized to process those notes. FLOG's `SB_BLOG_FAKE_MS` setting produces a fixed test reply when set, so leave it unset for real generation.
2. Download the draft using the Markdown export in FLOG's blog editor. Keep the export outside this checkout. Read the Markdown before previewing it and review any embedded links or HTML. FLOG can use placeholder filenames for attached images. Keep those files outside the checkout and remove unresolved image references from the preview copy when needed.
3. From the Lydia’s AX checkout, import the export and start the loopback-only development server.

   ```bash
   pnpm draft:import /path/to/flog-export.md ai-workflow
   pnpm dev --hostname 127.0.0.1
   ```

4. Open `http://127.0.0.1:3000/flog-ai-workflow`. Edit the private preview at `posts/_drafts/flog-ai-workflow.md`. A repeat import with the same name leaves the reviewed draft intact. To compare a new export, import it with a different name.

Files in `posts/_drafts/` are Git-ignored. Their previews are available by direct URL in development only, including when `ALLOW_DRAFTS=true` is used for ordinary posts in production. Private drafts are omitted from post lists, search, RSS, sitemap, and LLM files. Keep this dev server on loopback and share the draft with the owner through a private channel if they are reviewing remotely. Moving reviewed content into `posts/` is a separate publication decision.

## Assets

Put static assets under `public`. Images used by posts and config usually belong in `public/images` and are referenced from the site root:

```md
![Alt text](/images/example.jpg)
```

`next/image` allows local images under `/images/**` and remote HTTPS images.

## Generated Files

The build can regenerate:

- `public/feed.xml`
- `public/llms.txt`
- `public/llms-full.txt`

These files come from published posts and `config.yml`. Review generated diffs before committing them.

## Validation

For documentation-only changes:

```bash
pnpm lint
```

For code, config schema, content pipeline, or route changes:

```bash
pnpm run build
```

Use `pnpm lint:fix` when you want ESLint and formatters to apply safe fixes. The Git pre-commit hook runs `npx nano-staged`; the pre-push hook runs `pnpm run build`.

## Deployment

The template is designed for Vercel and can also run anywhere that supports a standard Next.js app.

Before deploying:

- Set `siteUrl` in `config.yml` to the public origin without a trailing slash.
- Confirm public images, icons, RSS settings, and comment settings are correct.
- Run `pnpm run build`.
- Review generated `public/feed.xml`, `public/llms.txt`, and `public/llms-full.txt` if they changed.
