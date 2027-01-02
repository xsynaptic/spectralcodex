import * as R from 'remeda';

import type { ComputedEntry } from '#lib/collections/collections-types.ts';

import { getCatalog } from '#lib/catalog/catalog-data.ts';
import { getMemberListing } from '#lib/catalog/catalog-utils.ts';
import { getThemesCollection } from '#lib/collections/themes/themes-data.ts';
import { createEntryMapDataFunction } from '#lib/map/map-data.ts';
import { hasEntries, sortByEntryCount } from '#lib/utils/collections.ts';

export async function createQueryThemesEntryFunction() {
	const { entries: themes } = await getThemesCollection();

	const catalog = await getCatalog();
	const getEntryMapData = await createEntryMapDataFunction();

	return function queryThemesEntry(entry: ComputedEntry<'themes'>) {
		const listing = getMemberListing(
			catalog.resolveIds([...entry.data._locations, ...entry.data._posts]),
		);

		const mapData = getEntryMapData(entry);

		const relatedThemeIds = R.pipe(
			themes,
			R.filter((theme) => theme.data.themes?.some(({ id }) => id === entry.id) ?? false),
			R.sort(sortByEntryCount),
			R.map((theme) => theme.id),
		);

		const backlinksCount = catalog.backlinksOf(entry.id).length;

		return {
			backlinksCount,
			...listing,
			mapData,
			relatedThemeIds,
		};
	};
}

export async function queryThemesIndex() {
	const { entries } = await getThemesCollection();

	const catalog = await getCatalog();

	return R.pipe(
		entries,
		R.filter(hasEntries),
		R.filter((entry) => !!entry.data.imageFeatured),
		R.sort(sortByEntryCount),
		catalog.resolve,
	);
}
