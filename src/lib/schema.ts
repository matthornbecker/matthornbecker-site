import { PERSON, SITE_TITLE } from '../consts';

/** Person schema.org JSON-LD, included on every page for AEO/SEO. */
export function personSchema(siteUrl: string) {
	return {
		'@context': 'https://schema.org',
		'@type': 'Person',
		name: PERSON.name,
		url: siteUrl,
		email: `mailto:${PERSON.email}`,
		jobTitle: PERSON.jobTitle,
		...(PERSON.sameAs.length > 0 ? { sameAs: PERSON.sameAs } : {}),
	};
}

export function websiteSchema(siteUrl: string) {
	return {
		'@context': 'https://schema.org',
		'@type': 'WebSite',
		name: SITE_TITLE,
		url: siteUrl,
	};
}
