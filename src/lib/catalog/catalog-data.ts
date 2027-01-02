import type { CollectionKey } from 'astro:content';

import { createSqliteCache } from '@spectralcodex/shared/cache';
import { getPublicId } from '@spectralcodex/shared/entries';
import { CUSTOM_CACHE_PATH } from 'astro:env/server';
import { performance } from 'node:perf_hooks';
import pMemoize from 'p-memoize';
import * as R from 'remeda';

import type { Catalog } from '#lib/catalog/catalog-factory.ts';
import type { CatalogCollectionKey, CatalogItem } from '#lib/catalog/catalog-types.ts';
import type { ComputedEntry } from '#lib/collections/collections-types.ts';

import { createCatalog } from '#lib/catalog/catalog-factory.ts';
import { createWordCountFunction } from '#lib/catalog/catalog-word-count.ts';
import { getLocationsCollection } from '#lib/collections/locations/locations-data.ts';
import { getPagesCollection } from '#lib/collections/pages/pages-data.ts';
import { getPostsCollection } from '#lib/collections/posts/posts-data.ts';
import {
	createPrimaryRegionFunction,
	getRegionsCollection,
} from '#lib/collections/regions/regions-data.ts';
import { getSeriesCollection } from '#lib/collections/series/series-data.ts';
import { getThemesCollection } from '#lib/collections/themes/themes-data.ts';
import { getMultilingualContent } from '#lib/i18n/i18n-utils.ts';
import { getImageFeaturedId, getImageHeroId } from '#lib/image/image-featured.ts';
import { isListed } from '#lib/utils/content-policy.ts';
import { getDescription } from '#lib/utils/description.ts';
import { getContentPath } from '#lib/utils/routing.ts';

let wordCountFunction: ReturnType<typeof createWordCountFunction> | undefined;

type CatalogEntry = ComputedEntry<CatalogCollectionKey>;

type RegionPrimaryIdFunction = (regions: Array<{ id: string }> | undefined) => string | undefined;

// Counts only; check-links owns the URL-capturing twin and the two agree on every entry
// Escaped parens truncate a match without splitting it, so a truncated URL cannot skew the count
function getLinksExternalCount(entry: ComputedEntry<CollectionKey>): number {
	let linksExternalCount = 0;

	if ('links' in entry.data) {
		linksExternalCount += entry.data.links?.length ?? 0;
	}
	if (entry.body) {
		linksExternalCount += (entry.body.match(/(?<!!)\[[^\]]*\]\(https?:\/\/[^)]+\)/g) ?? []).length;
	}
	return linksExternalCount;
}

function isUnlisted(entry: CatalogEntry) {
	return entry.collection === 'locations' && !isListed(entry.data);
}

function getWordCount(entry: ComputedEntry<CollectionKey>) {
	if (!wordCountFunction) {
		wordCountFunction = createWordCountFunction({
			cache: createSqliteCache(CUSTOM_CACHE_PATH, 'word-counts'),
		});
	}
	return wordCountFunction(entry);
}

const backlinkLinkPattern = /<Link id="([^"]+)"/g;

function aggregateSeriesWordCounts(
	series: Array<ComputedEntry<'series'>>,
	catalogItemsById: Map<string, CatalogItem>,
) {
	for (const entry of series) {
		const seriesCatalogItem = catalogItemsById.get(entry.id);

		if (!seriesCatalogItem) continue;

		seriesCatalogItem.wordCount = R.pipe(
			entry.data.seriesItems ?? [],
			R.map((seriesItem) => catalogItemsById.get(seriesItem)?.wordCount ?? 0),
			R.sum,
			Number,
		);
	}
}

async function buildCatalogItems(): Promise<Array<CatalogItem>> {
	const startTime = performance.now();

	const { entries: locations } = await getLocationsCollection();
	const { entries: pages } = await getPagesCollection();
	const { entries: posts } = await getPostsCollection();
	const { entries: regions } = await getRegionsCollection();
	const { entries: series } = await getSeriesCollection();
	const { entries: themes } = await getThemesCollection();

	const catalogEntries: Array<CatalogEntry> = [
		...pages,
		...posts,
		...locations,
		...regions,
		...themes,
		...series,
	];

	const getPrimaryRegion = await createPrimaryRegionFunction();
	const getRegionPrimaryId: RegionPrimaryIdFunction = (regions) => getPrimaryRegion(regions)?.id;

	const catalogItemsById = new Map<string, CatalogItem>();

	for (const entry of catalogEntries) {
		if (catalogItemsById.has(entry.id)) {
			throw new Error(
				`[Catalog] Duplicate ID found for "${entry.id}" across different collections!`,
			);
		}

		catalogItemsById.set(entry.id, createCatalogItem(entry, getRegionPrimaryId));
	}

	for (const entry of catalogEntries) {
		generateContentBacklinksFromMdxComponents(entry, catalogItemsById);
	}

	aggregateSeriesWordCounts(series, catalogItemsById);

	const endTime = performance.now();

	console.log(`[Catalog] Generated in ${(endTime - startTime).toFixed(5)}ms`);

	return [...catalogItemsById.values()];
}

function createCatalogItem(
	entry: CatalogEntry,
	getRegionPrimaryId: RegionPrimaryIdFunction,
): CatalogItem {
	const { data } = entry;

	const imageFeatured = 'imageFeatured' in data ? data.imageFeatured : undefined;

	return {
		backlinks: new Set<string>(),
		collection: entry.collection,
		dateCreated: data.dateCreated,
		dateRecorded: 'dateRecorded' in data ? data.dateRecorded : undefined,
		dateUpdated: 'dateUpdated' in data ? data.dateUpdated : undefined,
		description: getDescription(entry),
		entryQuality: data.entryQuality,
		hideFromLists: isUnlisted(entry),
		id: entry.id,
		imageHeroId: getImageHeroId({ imageFeatured }),
		imageId: getImageFeaturedId({ imageFeatured }),
		linksExternalCount: getLinksExternalCount(entry),
		locationCount: '_locationCount' in data ? data._locationCount : undefined,
		postCount: '_postCount' in data ? data._postCount : undefined,
		regionPrimaryId: getRegionPrimaryId('regions' in data ? data.regions : undefined),
		title: data.title,
		titleMultilingual: getMultilingualContent({ data, prop: 'title' })?.primary,
		url: getContentPath(entry.collection, getPublicId(entry)),
		wordCount: getWordCount(entry),
	};
}

function generateContentBacklinksFromMdxComponents(
	entry: ComputedEntry<CollectionKey>,
	catalogItemsById: Map<string, CatalogItem>,
) {
	if (!entry.body?.includes('<Link ')) return;

	for (const [, backlinkId] of entry.body.matchAll(backlinkLinkPattern)) {
		if (!backlinkId || backlinkId === entry.id) continue;

		const backlinkSet = catalogItemsById.get(backlinkId)?.backlinks;

		if (backlinkSet) backlinkSet.add(entry.id);
	}
}

export const getCatalog = pMemoize(async (): Promise<Catalog> => {
	const items = await buildCatalogItems();
	return createCatalog(items);
});
