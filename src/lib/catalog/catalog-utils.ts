import * as R from 'remeda';

import type { CatalogCollectionKey, CatalogItem } from '#lib/catalog/catalog-types.ts';

import { isListed, isListedQuality } from '#lib/utils/content-policy.ts';

const relatedCatalogItemsLimit = 25;

// Regions, themes, series, and pages link structurally; only these link editorially
const editorialCollections = new Set<CatalogCollectionKey>(['locations', 'posts']);

// Pre-migration originals; too small to hold up at hero scale
const legacyImagePrefix = 'errata/';

export function getMemberListing(members: ReadonlyArray<CatalogItem>) {
	const [featured, rest] = R.pipe(
		members,
		R.filter(isListed),
		R.partition((item) => hasFeaturedImage(item) && isFeaturedMember(item)),
	);

	return {
		catalogItems: rest.toSorted(sortCatalogByEntryQuality).slice(0, relatedCatalogItemsLimit),
		catalogItemsCount: rest.length,
		catalogItemsFiltered: featured.toSorted(sortCatalogByDate),
	};
}

function isFeaturedMember(item: CatalogItem) {
	return item.collection !== 'locations' || isListedQuality(item);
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

export function sortCatalogByEntryQuality(a: CatalogItem, b: CatalogItem): number {
	return b.entryQuality - a.entryQuality || sortCatalogByDate(a, b);
}
