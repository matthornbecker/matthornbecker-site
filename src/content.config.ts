import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const journal = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/journal' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		tags: z.array(z.string()).default([]),
		// Path to an image in /public, e.g. "/photos/some-photo.jpg".
		heroImage: z.string().optional(),
		heroImageAlt: z.string().optional(),
		draft: z.boolean().default(false),
	}),
});

export const collections = { journal };
