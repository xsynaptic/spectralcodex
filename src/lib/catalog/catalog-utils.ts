import * as R from 'remeda';

import type { CatalogCollectionKey, CatalogItem } from '#lib/catalog/catalog-types.ts';

const relatedCatalogItemsLimit = 25;

// Regions, themes, series, and pages link structurally; only these link editorially
const editorialCollections = new Set<CatalogCollectionKey>(['locations', 'posts']);

// Pre-migration originals; too small to hold up at hero scale
const legacyImagePrefix = 'errata/';

export function buildEntryCatalogItems(
	featured: ReadonlyArray<CatalogItem>,
	rest: ReadonlyArray<CatalogItem>,
	limit = relatedCatalogItemsLimit,
): {
	catalogItems: Array<CatalogItem>;
	catalogItemsCount: number;
	catalogItemsFiltered: Array<CatalogItem>;
} {
	const catalogItemsFiltered = R.pipe(
		featured,
		R.filter(hasFeaturedImage),
		R.sort(sortCatalogByDate),
	);

	const featuredIds = new Set(catalogItemsFiltered.map((item) => item.id));

	const catalogItemsAll = R.pipe(
		rest,
		R.filter((item) => !featuredIds.has(item.id)),
		R.sort(sortCatalogByEntryQuality),
	);

	return {
		catalogItems: catalogItemsAll.slice(0, limit),
		catalogItemsCount: catalogItemsAll.length,
		catalogItemsFiltered,
	};
}

export function hasFeaturedImage(item: CatalogItem): boolean {
	return !!item.imageId;
}

export function hasHighResolutionHeroImage(item: CatalogItem): boolean {
	return !!item.imageHeroId && !item.imageHeroId.startsWith(legacyImagePrefix);
}

export function isEditorialEntry(item: CatalogItem): boolean {
	return editorialCollections.has(item.collection);
}

export function sortCatalogByDate(a: CatalogItem, b: CatalogItem): number {
	return (b.dateUpdated ?? b.dateCreated).valueOf() - (a.dateUpdated ?? a.dateCreated).valueOf();
}

// Highest quality first, newest first on ties
export function sortCatalogByEntryQuality(a: CatalogItem, b: CatalogItem): number {
	return b.entryQuality - a.entryQuality || sortCatalogByDate(a, b);
}
