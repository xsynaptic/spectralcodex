import type { CollectionEntry } from 'astro:content';

import {
	buildResourceAssociation,
	createResourceMatcher,
} from '#lib/collections/resources/resources-association.ts';
import { createCollectionData, getRawCollection } from '#lib/utils/collections.ts';
import { collectUnlistedLocationIds, countContent } from '#lib/utils/content-policy.ts';

export type ResourceLink = NonNullable<ReturnType<ResolveResourceLinks>>[number];

export type ResourceSource = NonNullable<ReturnType<ResolveResourceSources>>[number];

type ResolveResourceLinks = Awaited<ReturnType<typeof createResolveResourceLinksFunction>>;

type ResolveResourceSources = Awaited<ReturnType<typeof createResolveResourceSourcesFunction>>;

export const getResourcesCollection = createCollectionData({
	collection: 'resources',
	async compute() {
		const [resources, locations, posts] = await Promise.all([
			getRawCollection('resources'),
			getRawCollection('locations'),
			getRawCollection('posts'),
		]);

		const { locationIdsByResourceId, postIdsByResourceId } = buildResourceAssociation(
			resources,
			locations,
			posts,
		);
		const unlistedLocationIds = collectUnlistedLocationIds(locations);

		return function computeResource(entry: CollectionEntry<'resources'>) {
			const _locations = locationIdsByResourceId.get(entry.id) ?? [];
			const _posts = postIdsByResourceId.get(entry.id) ?? [];

			return {
				_locations,
				_posts,
				...countContent({ locations: _locations, posts: _posts, unlistedLocationIds }),
			};
		};
	},
	label: 'Resources',
});

export async function createResolveResourceLinksFunction() {
	const { entries } = await getResourcesCollection();
	const matchResource = createResourceMatcher(entries);

	return function resolveResourceLinks(
		entry: CollectionEntry<'locations' | 'posts' | 'regions' | 'resources' | 'themes'>,
	) {
		const entryLinks =
			'links' in entry.data && entry.data.links && entry.data.links.length > 0
				? entry.data.links
				: undefined;

		return entryLinks
			?.map((entryLink) => {
				if (typeof entryLink === 'string') {
					const resource = matchResource(entryLink);

					return resource ? { id: resource.id, ...resource.data, url: entryLink } : undefined;
				}

				return entryLink;
			})
			.filter((link) => !!link);
	};
}

export async function createResolveResourceSourcesFunction() {
	const { entriesMap } = await getResourcesCollection();

	return function resolveResourceSources(
		entry: CollectionEntry<'locations' | 'posts' | 'regions' | 'resources' | 'themes'>,
	) {
		const entrySources =
			'sources' in entry.data && entry.data.sources && entry.data.sources.length > 0
				? entry.data.sources
				: undefined;

		return entrySources
			?.map((entrySource) => {
				if (typeof entrySource === 'string') {
					const resource = entriesMap.get(entrySource);

					return resource ? { id: resource.id, ...resource.data } : undefined;
				}

				return entrySource;
			})
			.filter((source) => !!source);
	};
}
