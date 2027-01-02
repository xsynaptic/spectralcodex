import * as R from 'remeda';

import type { ComputedEntry } from '#lib/collections/collections-types.ts';

import { getCatalog } from '#lib/catalog/catalog-data.ts';
import { getMemberListing } from '#lib/catalog/catalog-utils.ts';
import { createLocationsByIdsFunction } from '#lib/collections/locations/locations-data.ts';
import { createPrimaryRegionFunction } from '#lib/collections/regions/regions-data.ts';
import { getResourcesCollection } from '#lib/collections/resources/resources-data.ts';
import { getMapLanguages } from '#lib/i18n/i18n-utils.ts';
import { createMapDataFunction } from '#lib/map/map-data.ts';
import { getLocationsMapRule } from '#lib/map/map-locations.ts';
import { hasEntries, sortByEntryCount } from '#lib/utils/collections.ts';

export async function createQueryResourcesEntryFunction() {
	const getLocationsByIds = await createLocationsByIdsFunction();
	const catalog = await getCatalog();
	const getPrimaryRegion = await createPrimaryRegionFunction();
	const getMapData = await createMapDataFunction();

	return function queryResourcesEntry(entry: ComputedEntry<'resources'>) {
		const regionPrimary = getPrimaryRegion(entry.data.regions);

		const { catalogItemsFiltered: catalogItems } = getMemberListing(
			catalog.resolveIds([...entry.data._locations, ...entry.data._posts]),
		);

		const mapData = getMapData({
			mapId: `${entry.collection}/${entry.id}`,
			rule: getLocationsMapRule(getLocationsByIds(entry.data._locations)),
			...getMapLanguages(regionPrimary?.data._langCode),
		});

		return { catalogItems, mapData };
	};
}

export async function queryResourcesIndex() {
	const { entries } = await getResourcesCollection();

	return R.pipe(
		entries,
		R.filter((entry) => !!entry.data.showPage),
		R.filter(hasEntries),
		R.sort(sortByEntryCount),
	);
}
