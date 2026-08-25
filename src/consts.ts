// Central place for site-wide identity used across layouts, SEO tags, and
// structured data. Update these once and every page picks them up.

export const SITE_TITLE = 'Matt Hornbecker';
export const SITE_TAGLINE = 'Photos, life updates, and what I do';
export const SITE_DESCRIPTION =
	'Personal site of Matt Hornbecker — photography, life updates, and an about page for anyone who wants the short version of who I am and what I do.';

export const PERSON = {
	name: 'Matt Hornbecker',
	// TODO: confirm the public-facing contact email before launch.
	email: 'mhornbecker24@gmail.com',
	jobTitle: 'TODO: your title, e.g. "Software Engineer"',
	// TODO: add a real /resume.pdf to /public before launch.
	resumeUrl: '/resume.pdf',
	sameAs: [
		// TODO: add links to LinkedIn, GitHub, Instagram, etc.
		// 'https://www.linkedin.com/in/your-handle',
		// 'https://github.com/your-handle',
	],
	// TODO: replace with your real Instagram handle — used for the homepage
	// "On Instagram" section header link.
	instagramUrl: 'https://www.instagram.com/your-handle',
};

export const NAV_LINKS = [
	{ href: '/', label: 'Home' },
	{ href: '/about', label: 'About' },
	{ href: '/photos', label: 'Photos' },
	{ href: '/journal', label: 'Journal' },
];
