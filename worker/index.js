/**
 * Keeps the Instagram feed alive without manual token refreshes.
 *
 * - Every request except the token endpoint below is served straight from the
 *   static site (env.ASSETS), exactly as before.
 * - Once a day (cron in wrangler.jsonc) this refreshes the Instagram access
 *   token, which otherwise expires ~60 days after it was made, saves the new
 *   one in KV, and then calls a Cloudflare deploy hook so the site rebuilds.
 *   The rebuild re-fetches the feed, so thumbnails (whose Instagram links
 *   expire after a while) stay fresh too.
 * - During that build, scripts/generate-instagram.mjs asks GET /__ig/token for
 *   the current token, authenticated with the shared BUILD_KEY secret.
 *
 * Secrets on this Worker (set in Cloudflare, never in git):
 *   INSTAGRAM_ACCESS_TOKEN  seed token. Paste a freshly generated one here to
 *                           replace whatever is in KV (e.g. if it ever lapses).
 *   BUILD_KEY               shared with the build so only it can read the token.
 *   DEPLOY_HOOK_URL         Cloudflare deploy hook that rebuilds `main`.
 */

const REFRESH_EVERY_MS = 5 * 24 * 60 * 60 * 1000; // refresh every 5 days

async function sha256(text) {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Current token: KV's, unless the seed secret was replaced since we last saw it. */
async function currentToken(env) {
	const seed = env.INSTAGRAM_ACCESS_TOKEN ?? '';
	const seedHash = seed ? await sha256(seed) : '';
	const stored = await env.IG_KV.get('token', 'json');

	if (seed && (!stored || stored.seedHash !== seedHash)) {
		const fresh = { token: seed, seedHash, refreshedAt: 0 };
		await env.IG_KV.put('token', JSON.stringify(fresh));
		return fresh;
	}
	return stored;
}

async function refreshToken(env) {
	const state = await currentToken(env);
	if (!state?.token) {
		console.warn('[ig] No token to refresh. Set the INSTAGRAM_ACCESS_TOKEN secret.');
		return;
	}
	if (Date.now() - (state.refreshedAt ?? 0) < REFRESH_EVERY_MS) return;

	const url = new URL('https://graph.instagram.com/refresh_access_token');
	url.searchParams.set('grant_type', 'ig_refresh_token');
	url.searchParams.set('access_token', state.token);

	const res = await fetch(url);
	const body = await res.json().catch(() => ({}));
	if (!res.ok || !body.access_token) {
		// Common harmless case: a brand-new token can't be refreshed for its first 24h.
		console.warn(`[ig] Refresh failed: ${body?.error?.message ?? `HTTP ${res.status}`}`);
		return;
	}

	await env.IG_KV.put(
		'token',
		JSON.stringify({ token: body.access_token, seedHash: state.seedHash, refreshedAt: Date.now() })
	);
	console.log(`[ig] Token refreshed; good for ${Math.round((body.expires_in ?? 0) / 86400)} more days.`);
}

async function rebuildSite(env) {
	if (!env.DEPLOY_HOOK_URL) return;
	const res = await fetch(env.DEPLOY_HOOK_URL, { method: 'POST' });
	console.log(`[ig] Deploy hook: HTTP ${res.status}`);
}

function sameKey(a, b) {
	if (!a || !b || a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

export default {
	async fetch(request, env) {
		const { pathname } = new URL(request.url);

		if (pathname === '/__ig/token') {
			if (!sameKey(request.headers.get('x-build-key') ?? '', env.BUILD_KEY ?? '')) {
				return new Response('Not found', { status: 404 });
			}
			const state = await currentToken(env);
			return new Response(state?.token ?? '', {
				status: state?.token ? 200 : 204,
				headers: { 'cache-control': 'no-store' },
			});
		}

		return env.ASSETS.fetch(request);
	},

	async scheduled(_event, env, ctx) {
		ctx.waitUntil(
			(async () => {
				await refreshToken(env);
				await rebuildSite(env);
			})()
		);
	},
};
