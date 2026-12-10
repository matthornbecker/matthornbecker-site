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

The `/photos` page is a split landing (Digital / Film) linking to two separate galleries. Drop image files (`.jpg`, `.jpeg`, `.png`, `.webp`, `.avif`) into `/public/photos/digital` or `/public/photos/film` depending on which gallery they belong in — directly through GitHub's web UI works fine. That's it; the next build (triggered automatically by Cloudflare Pages on push to `main`) regenerates both gallery pages and the split landing's cover photos.

Alt text defaults to a cleaned-up version of the filename (`grand-canyon-sunset-02.jpg` → "Grand canyon sunset"). For real captions, tags, or better alt text, add an entry to that folder's `metadata.json` (`public/photos/digital/metadata.json` or `public/photos/film/metadata.json`) keyed by filename — see the example already in each file.

`/public/hero` works the same way and is optional. These photos fill the homepage cover (a framed photo that cross-fades to the next one every 6 seconds). Only landscape photos 3:2 or wider are used there, since the frame is wide; portrait and square ones are skipped. In `public/hero/metadata.json` you can also give each one a `title` (shown big under the photo) and a `location` (shown in the small "FR. 01 / 05" line). Without a title, the cover uses the photo's `caption`; with neither, no title shows. Like before, if it has images, the cover uses those; if it's empty, the homepage falls back to your `featured: true` photos across both digital and film (or, failing that, the newest ones).

Photos marked `featured: true` **with a `caption` set** also populate the homepage's staggered image/blurb section below the Instagram feed (up to 6, alternating sides, `Moments.astro`) — the caption is used as the blurb. A featured photo with no caption is skipped from that section (but still counts for the hero fallback above).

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

## Adding people ("My People")

Add a Markdown file to `src/content/people/`, e.g. `src/content/people/jane-doe.md`:

```markdown
---
name: "Jane Doe"
description: "One or two sentences on who this person is to you."
coverImage: "/people/jane-doe/cover.jpg"
coverImageAlt: "Descriptive alt text for the cover image."
photos:
  - src: "/people/jane-doe/2019.jpg"
    alt: "Descriptive alt text."
    year: "2019"
  - src: "/people/jane-doe/2024.jpg"
    alt: "Descriptive alt text."
    year: "2024"
draft: false
---
```

There's no body content for this collection — everything lives in the frontmatter. `/people` shows each person as a grid tile (`coverImage`); clicking one opens a lightbox with their `description` and a prev/next carousel through their `photos`, each labeled with its `year`. `year` and `photos` are both optional — with no `photos`, the lightbox just shows `coverImage` alone. Image files go anywhere under `/public` (e.g. `/public/people/jane-doe/2024.jpg`). `draft: true` keeps someone off the grid without deleting their file. `src/content/people/` starts empty — `/people` shows a "no one added yet" message until you add someone.

## Instagram feed setup

The homepage's "On Instagram" section is generated at build time by `scripts/generate-instagram.mjs`, which fetches your recent posts from Meta's Instagram API (Instagram Login) and writes `src/data/instagram.json`. Like the photo pipeline, this is a one-shot script wired into `predev`/`prebuild` — not a watcher. If no token is configured, or the API call fails, the script writes an empty feed and the section is simply omitted; it never fails the build.

**One-time setup:**

1. Your Instagram account needs to be a Creator or Business account (Settings → Account type).
2. Create a free app at [developers.facebook.com](https://developers.facebook.com/apps), add the **Instagram API setup with Instagram Login** product, and connect your Instagram account under **1. Generate access tokens**. Before generating a token, make sure the account has actually accepted the tester invite: on Instagram itself, go to **Settings → Apps and websites → Tester invites** and accept it — the app won't show up as "Active" under **Apps and websites** until you do this, and tokens generated before accepting will fail with an "Invalid Access Token" error.
3. Click **Generate token** next to your account. The token this produces is already usable directly — it does **not** need the `ig_exchange_token` long-lived exchange step (that call reliably fails against dashboard-generated tokens with a "Session key invalid" error; don't spend time on it, just use the token as-is).
4. Put the token in a local `.env` file (copy `.env.example`) for `npm run dev`/`npm run build` locally, and as an `INSTAGRAM_ACCESS_TOKEN` environment variable in your Cloudflare project settings for production builds. Neither file nor value should ever be committed to git.

**Refreshing (automatic):** the site's Worker (`worker/index.js`) refreshes the token every few days on a daily cron, stores the latest one in a KV namespace, and triggers a rebuild each morning through a Cloudflare deploy hook, so the feed and its thumbnails stay current. Builds fetch the current token from the Worker (`IG_TOKEN_URL` + `BUILD_KEY` build variables). If the token ever lapses anyway (e.g. you changed your Instagram password or removed the app), generate a fresh one from the Meta dashboard and paste it into the Worker's `INSTAGRAM_ACCESS_TOKEN` secret in Cloudflare (Workers & Pages → matthornbecker-site → Settings → Variables and Secrets); the Worker picks up the new one on its next run.

## Before launch — outstanding TODOs

- **Domain**: `astro.config.mjs` is set to `https://matthornbecker.xyz` (feeds canonical URLs, Open Graph tags, the sitemap, and `robots.txt`), but the domain itself still needs to be connected to the Cloudflare Worker under its **Domains** tab — until then, the site is only reachable at its `*.workers.dev` URL.
- **About page content**: `src/pages/about.astro` has `[TODO: ...]` placeholders for the bio, role/title, city, and the direct "who is this and what do they do" opening line.
- **Headshot**: the About page shows a photo at `/public/headshot.jpg` (left column, next to the bio) — add that file (recommended: a 4:5 portrait crop, at least 600×750).
- **Default social share image**: `src/components/SeoHead.astro` falls back to `/og-default.jpg` when a page doesn't set its own `image`. Add that file to `/public` (recommended: 1200×630).
- **Photos & hero images**: `/public/photos/digital`, `/public/photos/film`, and `/public/hero` are all currently empty aside from their `metadata.json` placeholders.

## Deployment (Cloudflare Pages)

- Build command: `npm run build`
- Output directory: `dist`
- Any push to `main` (including a photo added via GitHub's web UI) triggers a rebuild.

### Photo sections

Film and Digital are each split into five sections. Each section is a folder and a page:

| Section | Film | Digital |
| --- | --- | --- |
| Mile Markers | `public/photos/film/mile-markers/` | `public/photos/digital/mile-markers/` |
| Winter | `public/photos/film/winter/` | `public/photos/digital/winter/` |
| Rivers & Lakes | `public/photos/film/rivers-and-lakes/` | `public/photos/digital/rivers-and-lakes/` |
| High Country | `public/photos/film/high-country/` | `public/photos/digital/high-country/` |
| Home / Flight Log | `public/photos/film/home/` | `public/photos/digital/flight-log/` |

Pages follow the folders, e.g. `/photos/film/winter` or `/photos/digital/flight-log`. Drop photos into the right folder. Each folder has its own optional `metadata.json` (same format as above). A photo marked `"featured": true` becomes that section's cover card; otherwise the newest one is. Section names and order live in `src/config/photo-sections.json`.
