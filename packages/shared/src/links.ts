export type ContentLink = string | { url: string };

export function getLinkUrls(links: Array<ContentLink> | undefined): Array<string> {
	if (!links) return [];

	return links.map((link) => (typeof link === 'string' ? link : link.url));
}
