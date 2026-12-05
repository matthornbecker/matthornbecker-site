#!/usr/bin/env node
/**
 * Build-time Instagram feed generator.
 *
 * Fetches recent media from the Instagram API (Instagram Login, Creator/
 * Business accounts) using a long-lived access token, and writes a plain
 * JSON data file that the homepage's Instagram section reads at build time.
 * This is a one-shot script — it runs once per `npm run dev` / `npm run
 * build` (see the pre* hooks in package.json), NOT a long-running watcher.
 *
 * Requires INSTAGRAM_ACCESS_TOKEN in the environment (a .env file locally,
 * a Cloudflare Pages environment variable in production). If the token is
 * missing or the API call fails (e.g. an expired token), this logs a
 * warning and writes an empty feed rather than failing the build — see
 * README.md for how to generate and refresh the token.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

const ROOT = path.resolve(import.meta.dirname, '..');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const OUT_FILE = path.join(DATA_DIR, 'instagram.json');

const MEDIA_FIELDS = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp';
const FETCH_LIMIT = 24;
const ALT_TEXT_MAX_LENGTH = 150;

try {
	process.loadEnvFile();
} catch {
	// No .env file (e.g. in CI/production, where the token is injected directly
	// as an environment variable) — nothing to do.
}

/** Turn a post caption into short, sentence-like alt text. */
function altFromCaption(caption) {
	if (!caption) return 'Photo from Instagram';
	const cleaned = caption
		.split('\n')[0]
		.replace(/#\S+/g, '')
		.replace(/\s+/g, ' ')
		.trim();
	if (!cleaned) return 'Photo from Instagram';
	return cleaned.length > ALT_TEXT_MAX_LENGTH ? `${cleaned.slice(0, ALT_TEXT_MAX_LENGTH).trim()}…` : cleaned;
}

async function fetchRecentMedia(accessToken) {
	const url = new URL('https://graph.instagram.com/me/media');
	url.searchParams.set('fields', MEDIA_FIELDS);
	url.searchParams.set('limit', String(FETCH_LIMIT));
	url.searchParams.set('access_token', accessToken);

	const res = await fetch(url);
	const body = await res.json();

	if (!res.ok) {
		const message = body?.error?.message ?? `HTTP ${res.status}`;
		throw new Error(message);
	}

	return body.data ?? [];
}

/**
 * The site's Worker (worker/index.js) refreshes the token automatically and
 * keeps the latest one in KV. In Cloudflare builds, IG_TOKEN_URL and BUILD_KEY
 * are set so this script can ask the live Worker for it. Falls back to the
 * INSTAGRAM_ACCESS_TOKEN env var (e.g. locally, or before the Worker exists).
 */
async function tokenFromWorker() {
	const url = process.env.IG_TOKEN_URL;
	const key = process.env.BUILD_KEY;
	if (!url || !key) return null;
	try {
		const res = await fetch(url, { headers: { 'x-build-key': key } });
		const token = res.ok ? (await res.text()).trim() : '';
		if (token) return token;
		console.warn(`[generate-instagram] Token endpoint returned HTTP ${res.status}; falling back to INSTAGRAM_ACCESS_TOKEN.`);
	} catch (err) {
		console.warn(`[generate-instagram] Could not reach token endpoint (${err.message}); falling back to INSTAGRAM_ACCESS_TOKEN.`);
	}
	return null;
}

async function main() {
	await mkdir(DATA_DIR, { recursive: true });

	const accessToken = (await tokenFromWorker()) ?? process.env.INSTAGRAM_ACCESS_TOKEN;
	if (!accessToken) {
		console.warn('[generate-instagram] No INSTAGRAM_ACCESS_TOKEN set — writing an empty feed. See README.md.');
		await writeFile(OUT_FILE, '[]\n');
		return;
	}

	let media;
	try {
		media = await fetchRecentMedia(accessToken);
	} catch (err) {
		console.warn(
			`[generate-instagram] Could not fetch Instagram media (${err.message}). Writing an empty feed — ` +
				'the token may have expired; see README.md for how to refresh it.'
		);
		await writeFile(OUT_FILE, '[]\n');
		return;
	}

	const photos = media
		.filter((item) => item.media_type === 'IMAGE' || item.media_type === 'CAROUSEL_ALBUM' || item.media_type === 'VIDEO')
		.map((item) => ({
			id: item.id,
			// Videos/Reels have no static media_url — use their thumbnail instead.
			src: item.media_type === 'VIDEO' ? item.thumbnail_url : item.media_url,
			alt: altFromCaption(item.caption),
			url: item.permalink,
			caption: item.caption ?? null,
			date: item.timestamp,
			isVideo: item.media_type === 'VIDEO',
		}));

	await writeFile(OUT_FILE, JSON.stringify(photos, null, 2) + '\n');
	console.log(`[generate-instagram] Wrote ${photos.length} Instagram photo(s).`);
}

main().catch((err) => {
	console.error('[generate-instagram] Failed:', err);
	process.exitCode = 1;
});
