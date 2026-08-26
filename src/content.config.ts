import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const work = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/work' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		date: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		// Tech/tools used — also drives the /work/tag/<tag> filter pages.
		tags: z.array(z.string()).default([]),
		// Path to an image in /public, e.g. "/work/some-project/cover.jpg".
		coverImage: z.string(),
		coverImageAlt: z.string(),
		// External links for this project — e.g. { label: "Live site", url: "https://..." }.
		links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
		draft: z.boolean().default(false),
	}),
});

const people = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/people' }),
	schema: z.object({
		name: z.string(),
		// Who they are — shown in the lightbox alongside their photos.
		description: z.string(),
		// Path to an image in /public, e.g. "/people/some-name/cover.jpg" — shown on the /people grid.
		coverImage: z.string(),
		coverImageAlt: z.string(),
		// The "through the years" set shown in the lightbox's carousel.
		photos: z
			.array(
				z.object({
					src: z.string(),
					alt: z.string(),
					year: z.string().optional(),
				})
			)
			.default([]),
		draft: z.boolean().default(false),
	}),
});

export const collections = { work, people };
