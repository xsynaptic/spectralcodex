import type { ContentLink } from '@spectralcodex/shared/links';

import { getLinkUrls } from '@spectralcodex/shared/links';

export interface ResourceAssociation {
	locationIdsByResourceId: Map<string, Array<string>>;
	postIdsByResourceId: Map<string, Array<string>>;
}

interface ContentLike {
	data: {
		links?: Array<ContentLink> | undefined;
		sources?: Array<object | string> | undefined;
	};
	id: string;
}

// Structural shapes, so collection entries and plain test literals both satisfy them
interface ResourceLike {
	data: {
		match?: Array<string> | string | undefined;
	};
	id: string;
}

// Longest pattern first, because one Resource's address can contain another's: `tfai.openmuseum.tw` contains `openmuseum.tw`
export function createResourceMatcher<Resource extends ResourceLike>(
	resources: ReadonlyArray<Resource>,
) {
	const candidates = resources
		.flatMap((resource) =>
			[resource.data.match ?? []].flat().map((pattern) => ({ pattern, resource })),
		)
		.toSorted((a, b) => b.pattern.length - a.pattern.length);

	return function matchResource(linkUrl: string): Resource | undefined {
		return candidates.find(({ pattern }) => linkUrl.includes(pattern))?.resource;
	};
}

export function buildResourceAssociation(
	resources: ReadonlyArray<ResourceLike>,
	locations: ReadonlyArray<ContentLike>,
	posts: ReadonlyArray<ContentLike>,
): ResourceAssociation {
	const locationIdsByResourceId = new Map<string, Array<string>>();
	const postIdsByResourceId = new Map<string, Array<string>>();
	const matchResource = createResourceMatcher(resources);

	for (const resource of resources) {
		locationIdsByResourceId.set(resource.id, []);
		postIdsByResourceId.set(resource.id, []);
	}

	function collectContentIds(
		content: ReadonlyArray<ContentLike>,
		idsByResourceId: Map<string, Array<string>>,
	) {
		for (const entry of content) {
			const resourceIds = getSourceIds(entry.data.sources);

			for (const linkUrl of getLinkUrls(entry.data.links)) {
				const resource = matchResource(linkUrl);

				if (resource) resourceIds.add(resource.id);
			}

			for (const resourceId of resourceIds) {
				idsByResourceId.get(resourceId)?.push(entry.id);
			}
		}
	}

	collectContentIds(locations, locationIdsByResourceId);
	collectContentIds(posts, postIdsByResourceId);

	return { locationIdsByResourceId, postIdsByResourceId };
}

// Object-form sources are resources written inline; only string sources reference a resource entry
function getSourceIds(sources: ContentLike['data']['sources']): Set<string> {
	if (!sources) return new Set<string>();

	return new Set(sources.filter((source) => typeof source === 'string'));
}
