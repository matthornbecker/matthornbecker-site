# matthornbecker-site

Matt Hornbecker's personal site — built with [Astro](https://astro.build), static output, deployed on Cloudflare Pages.

## Stack

- **Astro** (static output, no server runtime needed)
- **Content Collections** for Work / case studies (Markdown files, type-checked frontmatter)
- A small **build-time script** (`scripts/generate-photos.mjs`) that scans `/public/photos` and `/public/hero` and generates the data the Photos page and homepage background read from
- **@astrojs/sitemap** for `sitemap-index.xml`; `robots.txt` is a tiny endpoint that points at it
- No client-side framework, no CSS framework — plain CSS with custom properties (`src/styles/global.css`)

## Local development

```bash
npm install
npm run dev
```

`npm run dev` and `npm run build` both run `scripts/generate-photos.mjs` first (via the `predev`/`prebuild` npm hooks), so the gallery and homepage background are always in sync with whatever's currently in `/public/photos` and `/public/hero`. This is a one-shot script, not a watcher — if you add a photo while the dev server is already running, restart it (or rerun `npm run generate:photos`) to pick it up.

## Adding photos

Drop image files (`.jpg`, `.jpeg`, `.png`, `.webp`, `.avif`) into `/public/photos` — directly through GitHub's web UI works fine. That's it; the next build (triggered automatically by Cloudflare Pages on push to `main`) regenerates the [Photos](/photos) page.

Alt text defaults to a cleaned-up version of the filename (`grand-canyon-sunset-02.jpg` → "Grand canyon sunset"). For real captions, tags, or better alt text, add an entry to `public/photos/metadata.json` keyed by filename — see the example already in that file.

`/public/hero` works the same way and is optional: if it has images, the homepage's rotating background uses those; if it's empty, the homepage falls back to your `featured: true` photos from `/public/photos` (or, failing that, the newest ones).

## Adding work / case studies

Add a Markdown file to `src/content/work/`, e.g. `src/content/work/my-project.md`:

```markdown
---
title: "Project title"
description: "One or two sentences for the project card and SEO meta description."
date: 2026-09-01
tags: ["Astro", "TypeScript"]
coverImage: "/work/my-project/cover.jpg"
coverImageAlt: "Descriptive alt text for the cover image."
links:
  - label: "Live site"
    url: "https://example.com"
  - label: "GitHub"
    url: "https://github.com/you/my-project"
draft: false
---

The full case-study write-up goes here.
```

- `coverImage` / `coverImageAlt` are required — the `/work` grid is image-forward, so every project needs a cover photo. Add the image file anywhere under `/public` (e.g. `/public/work/my-project/cover.jpg`) and point `coverImage` at that path.
- `draft: true` keeps a project out of the listing, individual page, and tag pages without deleting it.
- `links` is optional and can hold any number of entries (live site, repo, case-study PDF, etc.) — they render as buttons on the project page.
- `tags` are your tech/tools for that project; tag pages are generated automatically at `/work/tag/<tag>` for every tag in use.
- `src/content/work/` starts empty — no sample project ships with the scaffold, since a real cover image is required for the layout to look right. `/work` shows a clean "no projects yet" message until you add one.

## Instagram feed setup

The homepage's "On Instagram" section is generated at build time by `scripts/generate-instagram.mjs`, which fetches your recent posts from Meta's Instagram API (Instagram Login) and writes `src/data/instagram.json`. Like the photo pipeline, this is a one-shot script wired into `predev`/`prebuild` — not a watcher. If no token is configured, or the API call fails, the script writes an empty feed and the section is simply omitted; it never fails the build.

**One-time setup:**

1. Your Instagram account needs to be a Creator or Business account (Settings → Account type).
2. Create a free app at [developers.facebook.com](https://developers.facebook.com/apps), add the **Instagram API setup with Instagram Login** product, and follow Meta's flow to authorize it against your account. This gets you a short-lived access token.
3. Exchange it for a long-lived token (valid 60 days):
   ```bash
   curl -i -X GET "https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=<APP_SECRET>&access_token=<SHORT_LIVED_TOKEN>"
   ```
4. Put the resulting token in a local `.env` file (copy `.env.example`) for `npm run dev`/`npm run build` locally, and as an `INSTAGRAM_ACCESS_TOKEN` environment variable in your Cloudflare Pages project settings for production builds. Neither file nor value should ever be committed to git.

**Refreshing the token (roughly every 60 days):** the long-lived token can be refreshed any time before it expires, extending it another 60 days:

```bash
curl -i -X GET "https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=<CURRENT_TOKEN>"
```

Update the `INSTAGRAM_ACCESS_TOKEN` value in Cloudflare Pages (and your local `.env`, if you want dev builds to keep working) with the new token from the response, then trigger a rebuild. This is a manual step by design — a missed refresh just means the Instagram section quietly stops updating until you refresh it, it won't break the site. Worth setting a recurring calendar reminder.

## Before launch — outstanding TODOs

- **Domain**: `astro.config.mjs` has a placeholder `site` URL (`https://matthornbecker.com`). Update it to the real domain — it feeds canonical URLs, Open Graph tags, the sitemap, and `robots.txt`.
- **About page content**: `src/pages/about.astro` has `[TODO: ...]` placeholders for the bio, role/title, city, and the direct "who is this and what do they do" opening line.
- **Resume**: add the actual file at `public/resume.pdf` (the About page already links to `/resume.pdf`).
- **Contact / social links**: `src/consts.ts` (`PERSON` object) — confirm the public-facing email, set `jobTitle`, `instagramUrl`, and add `sameAs` links (LinkedIn, GitHub, Instagram, etc.) if wanted. `PERSON.sameAs` also feeds the Person schema's `sameAs` field.
- **Instagram feed**: see "Instagram feed setup" above — needs a one-time token setup before the homepage's "On Instagram" section will show anything.
- **Default social share image**: `src/components/SeoHead.astro` falls back to `/og-default.jpg` when a page doesn't set its own `image`. Add that file to `/public` (recommended: 1200×630).
- **Photos & hero images**: both `/public/photos` and `/public/hero` are currently empty aside from their `metadata.json` placeholders.

## Deployment (Cloudflare Pages)

- Build command: `npm run build`
- Output directory: `dist`
- Any push to `main` (including a photo added via GitHub's web UI) triggers a rebuild.
