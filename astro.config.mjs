// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// TODO: replace with the real production domain once it's chosen/registered.
// This must be correct before launch — it feeds canonical URLs, OG tags,
// the sitemap, and robots.txt.
const SITE_URL = 'https://matthornbecker.com';

// https://astro.build/config
export default defineConfig({
	site: SITE_URL,
	trailingSlash: 'never',
	integrations: [sitemap()],
	image: {
		// Photos are pre-optimized JPEGs served straight from /public/photos,
		// so no on-the-fly image service is required.
	},
});
