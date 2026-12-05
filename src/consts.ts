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
	// TODO: confirm this reads the way you want on the About page lede.
	jobTitle: 'Marketing Automation Consultant',
	resumeUrl: '/resume.pdf',
	sameAs: [
		'https://www.instagram.com/hi_iamhornbeck/',
		'https://www.linkedin.com/in/matt-hornbecker-99120bb5',
		// TODO: add more links if wanted — GitHub, etc.
		// 'https://github.com/your-handle',
	],
	instagramUrl: 'https://www.instagram.com/hi_iamhornbeck/',
	linkedinUrl: 'https://www.linkedin.com/in/matt-hornbecker-99120bb5',
};

export const NAV_LINKS: { href: string; label: string; match?: string[] }[] = [
	{ href: '/', label: 'Home' },
	{ href: '/about', label: 'About' },
	{ href: '/photos', label: 'Photos' },
	// Experience covers the landing page plus both resumes (life + /work).
	{ href: '/experience', label: 'Experience', match: ['/experience', '/work'] },
	{ href: '/people', label: 'My People' },
];
