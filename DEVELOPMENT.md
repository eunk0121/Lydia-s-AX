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

## Generate and review private FLOG drafts

Run the FLOG workspace and Lydia’s AX on the same Mac. The administrator page and API are disabled on Vercel. The public blog uses the deployment steps above.

### Start FLOG locally

Use the authorized standalone FLOG workspace in its own directory. Set `SB_DATA_DIR` to a dedicated local directory outside both repositories. If the workspace uses `STUDIO_PASSWORD`, set it in the terminal that starts FLOG. Leave `SB_BLOG_FAKE_MS` unset for actual generation with the existing authorized local Codex session.

From the FLOG directory, install its dependencies and bind Vite to loopback.

```bash
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

### Start Lydia’s AX locally

Copy `.env.example` to `.env.local` in Lydia’s AX and configure these settings there.

| Variable               | Purpose                                                                          |
| ---------------------- | -------------------------------------------------------------------------------- |
| `ADMIN_PASSWORD`       | Administrator login password                                                     |
| `ADMIN_SESSION_SECRET` | Independent random secret of at least 32 bytes for signing administrator cookies |
| `FLOG_STUDIO_URL`      | Local FLOG origin. Use `http://127.0.0.1:5173` with the command above            |
| `FLOG_STUDIO_PASSWORD` | Password matching the local FLOG `STUDIO_PASSWORD`, if one is set                |

From the Lydia’s AX checkout, run `pnpm dev --hostname 127.0.0.1`. Open `http://127.0.0.1:3000/admin`, sign in, and enter a topic with approved reference notes. Select the resulting draft once it is ready, then sign out when you are done. The feature generates and previews private drafts; transferring a reviewed draft into `posts/` is a separate workflow.

If either administrator setting is missing, authentication fails. A session expires after eight hours. The local server limits failed login attempts and delays each failed password check.

### Draft interface

- `POST /api/admin/drafts` accepts `topic` and `notes` and returns an `id` with status 202. The adapter reserves a project with FLOG’s `PUT /api/studio-store` and starts the queue with `POST /api/studio-blog`, passing the `projectId` and `prompt`.
- `GET /api/admin/drafts?id=<id>` returns the private list with the selected completed article’s `markdown`, `category` and `tags` alongside its `id`, `title`, `status` and `updatedAt`. The adapter combines `GET /api/studio-store` and `GET /api/studio-blog`. FLOG also supports a project lookup at `GET /api/studio-blog?project=<id>`.
- Lydia’s AX draft IDs use `lydia-ax-<UUID>`. FLOG saves the corresponding `kind: blog` project in the `sb-projects` entry in `$SB_DATA_DIR/store.json`. The source article is the project’s `blog` object, including its `title`, `lede`, optional `callout`, `category`, `tags` and `sections[].blocks`. The administrator preview derives Markdown from those fields. These drafts remain in FLOG’s local store.
