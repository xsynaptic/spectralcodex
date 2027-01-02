import * as R from 'remeda';

import type { ComputedEntry } from '#lib/collections/collections-types.ts';

import { getCatalog } from '#lib/catalog/catalog-data.ts';
import { getMemberListing } from '#lib/catalog/catalog-utils.ts';
import {
	createRegionAncestorsFunction,
	createRegionsByIdsFunction,
	getRegionsCollection,
} from '#lib/collections/regions/regions-data.ts';
import { getRegionsOptions } from '#lib/collections/regions/regions-options.ts';
import { createEntryMapDataFunction } from '#lib/map/map-data.ts';
import { hasEntries, sortByEntryCount } from '#lib/utils/collections.ts';

export async function createQueryRegionsEntryFunction() {
	const getRegionAncestors = await createRegionAncestorsFunction();
	const catalog = await getCatalog();
	const getEntryMapData = await createEntryMapDataFunction();

	return function queryRegionsEntry(entry: ComputedEntry<'regions'>) {
		const ancestors = getRegionAncestors(entry);

		const listing = getMemberListing(
			catalog.resolveIds([...entry.data._locations, ...entry.data._posts]),
		);

		const regionsOption = getRegionsOptions(ancestors.length);

		const mapData = getEntryMapData(entry);

		const backlinksCount = catalog.backlinksOf(entry.id).length;

		return {
			backlinksCount,
			...listing,
			mapData,
			regionsOption,
		};
	};
}

export async function createRegionsRelatedFunction() {
	const getRegionsByIds = await createRegionsByIdsFunction();

	return function getRegionsRelated(ids: Array<string>, limit: number) {
		return R.pipe(
			ids,
			getRegionsByIds,
			R.filter(hasEntries),
			R.sort(sortByEntryCount),
			R.take(limit),
		);
	};
}

export async function queryRegionsIndex() {
	const { entries } = await getRegionsCollection();
	const catalog = await getCatalog();

	return R.pipe(
		entries,
		R.filter(({ data }) => data.parent === undefined),
		R.filter(hasEntries),
		R.sort(sortByEntryCount),
		catalog.resolve,
	);
}
