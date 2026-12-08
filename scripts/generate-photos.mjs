#!/usr/bin/env node
/**
 * Build-time photo gallery generator.
 *
 * Scans /public/photos/digital and /public/photos/film (plus the smaller
 * /public/hero folder used for the homepage's rotating background) and
 * writes plain JSON data files that the Astro pages import at build time.
 * This is a one-shot script — it runs once per `npm run dev` / `npm run
 * build` (see the pre* hooks in package.json), NOT a long-running watcher.
 * Adding a photo via GitHub's web UI triggers a fresh Cloudflare build,
 * which reruns this script and regenerates the gallery automatically.
 */
import { readdir, readFile, mkdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const HERO_DIR = path.join(ROOT, 'public', 'hero');
const DATA_DIR = path.join(ROOT, 'src', 'data');
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);

/** Photo categories — each is its own folder under /public/photos, and its
 * own gallery page at /photos/<category>. */
const CATEGORIES = {
	digital: path.join(ROOT, 'public', 'photos', 'digital'),
	film: path.join(ROOT, 'public', 'photos', 'film'),
};

/** Turn "grand-canyon_sunset-02.jpg" into "Grand canyon sunset". */
function altFromFilename(filename) {
	const base = filename.replace(/\.[^.]+$/, '');
	const words = base
		.replace(/[-_]+/g, ' ')
		.replace(/\d+$/, '')
		.trim()
		.toLowerCase();
	if (!words) return 'Untitled photo';
	return words.charAt(0).toUpperCase() + words.slice(1);
}

function slugFromFilename(filename) {
	return filename
		.replace(/\.[^.]+$/, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

async function readMetadataOverrides(dir) {
	try {
		const raw = await readFile(path.join(dir, 'metadata.json'), 'utf-8');
		return JSON.parse(raw);
	} catch (err) {
		if (err.code !== 'ENOENT') {
			console.warn(`[generate-photos] Could not parse metadata.json in ${dir}: ${err.message}`);
		}
		return {};
	}
}

async function listImageFiles(dir) {
	try {
		const entries = await readdir(dir, { withFileTypes: true });
		return entries
			.filter((e) => e.isFile() && IMAGE_EXTENSIONS.has(path.extname(e.name).toLowerCase()))
			.map((e) => e.name)
			.sort();
	} catch (err) {
		if (err.code === 'ENOENT') return [];
		throw err;
	}
}

async function buildPhotoRecord(dir, urlBase, filename, overrides, category = null) {
	const filePath = path.join(dir, filename);
	const [meta, fileStat] = await Promise.all([sharp(filePath).metadata(), stat(filePath)]);
	const override = overrides[filename] ?? {};

	return {
		slug: override.slug ?? slugFromFilename(filename),
		filename,
		src: `${urlBase}/${filename}`,
		width: meta.width ?? 0,
		height: meta.height ?? 0,
		alt: override.alt ?? altFromFilename(filename),
		caption: override.caption ?? null,
		title: override.title ?? null,
		location: override.location ?? null,
		tags: override.tags ?? [],
		featured: override.featured === true,
		date: override.date ?? fileStat.mtime.toISOString(),
		category,
	};
}

/** Each category is split into sections, one subfolder each
 * (src/config/photo-sections.json): /public/photos/<category>/<section>/.
 * Photos left loose in /public/photos/<category> still work; they just have
 * no section. */
async function readSections(category) {
	const raw = await readFile(path.join(ROOT, 'src', 'config', 'photo-sections.json'), 'utf-8');
	return (JSON.parse(raw)[category] ?? []).map((s) => s.slug);
}

async function buildCategory(category, dir) {
	await mkdir(dir, { recursive: true });
	const overrides = await readMetadataOverrides(dir);
	const files = await listImageFiles(dir);
	const loose = await Promise.all(
		files.map((filename) => buildPhotoRecord(dir, `/photos/${category}`, filename, overrides, category))
	);

	const sectioned = [];
	for (const section of await readSections(category)) {
		const sectionDir = path.join(dir, section);
		await mkdir(sectionDir, { recursive: true });
		const sectionOverrides = { ...overrides, ...(await readMetadataOverrides(sectionDir)) };
		const sectionFiles = await listImageFiles(sectionDir);
		const records = await Promise.all(
			sectionFiles.map((filename) =>
				buildPhotoRecord(sectionDir, `/photos/${category}/${section}`, filename, sectionOverrides, category)
			)
		);
		// Prefix slugs so the same filename in two sections can't collide.
		sectioned.push(...records.map((r) => ({ ...r, slug: `${section}-${r.slug}`, section })));
	}

	return [...loose.map((r) => ({ ...r, section: null })), ...sectioned];
}

async function main() {
	await mkdir(HERO_DIR, { recursive: true });
	await mkdir(DATA_DIR, { recursive: true });

	const categoryResults = await Promise.all(
		Object.entries(CATEGORIES).map(([category, dir]) => buildCategory(category, dir))
	);
	const photos = categoryResults.flat();
	photos.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

	const heroOverrides = await readMetadataOverrides(HERO_DIR);
	const heroFiles = await listImageFiles(HERO_DIR);
	let hero = await Promise.all(heroFiles.map((filename) => buildPhotoRecord(HERO_DIR, '/hero', filename, heroOverrides)));

	// No dedicated /public/hero images? Fall back to featured (or newest) gallery photos
	// so the homepage still has something to rotate through.
	if (hero.length === 0 && photos.length > 0) {
		const featured = photos.filter((p) => p.featured);
		hero = (featured.length > 0 ? featured : photos).slice(0, 8);
	}

	await writeFile(path.join(DATA_DIR, 'photos.json'), JSON.stringify(photos, null, 2) + '\n');
	await writeFile(path.join(DATA_DIR, 'hero.json'), JSON.stringify(hero, null, 2) + '\n');

	const counts = Object.keys(CATEGORIES)
		.map((category) => `${photos.filter((p) => p.category === category).length} ${category}`)
		.join(', ');
	console.log(`[generate-photos] Wrote ${photos.length} gallery photo(s) (${counts}) and ${hero.length} hero photo(s).`);
}

main().catch((err) => {
	console.error('[generate-photos] Failed:', err);
	process.exitCode = 1;
});
