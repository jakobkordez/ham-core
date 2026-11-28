/** Public origin of the deployed site, used for canonical and social URLs */
export const SITE_URL = 'https://cc.jkob.cc';

export const SITE_NAME = 'Callsign Checker';

/** Social preview image, served from `static/` */
export const OG_IMAGE = {
	url: `${SITE_URL}/og-image.png`,
	width: 1200,
	height: 630,
	alt: 'Callsign Checker decoding 9K/S52KJ/P: operating from Kuwait, licensed in Slovenia, portable'
};

export const AUTHOR = {
	name: 'Jakob Kordež',
	callsign: 'S52KJ',
	url: 'https://jkob.cc/'
};

/** Absolute URL for a site path, e.g. `/about/` */
export function absoluteUrl(path: string): string {
	return new URL(path, SITE_URL).href;
}

/**
 * Serialize structured data for a `<script type="application/ld+json">` tag.
 * `<` is escaped so the JSON can never close the script element early.
 */
export function jsonLdScript(data: Record<string, unknown>): string {
	const json = JSON.stringify(data).replace(/</g, '\\u003c');
	return `<script type="application/ld+json">${json}</script>`;
}
