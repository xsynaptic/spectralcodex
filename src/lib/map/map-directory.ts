import type {
	MapFeaturesRule,
	MapPayloadBase,
	MapScope,
	MapSourceItem,
} from '@spectralcodex/map-codec';

import {
	getMapPayloadId,
	getMapPayloadUrl,
	getMapRowUrl,
	mapPayloadName,
	selectMapRows,
} from '@spectralcodex/map-codec';
import { buildMapDirectory, hashMapPayloads } from '@spectralcodex/map-codec/directory';
import { MapDivisionMaskSchema } from '@spectralcodex/map-codec/schemas';
import { getCachePaths } from '@spectralcodex/shared/paths';
import { CUSTOM_CACHE_PATH } from 'astro:env/server';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import pMemoize from 'p-memoize';
import * as R from 'remeda';

import type { Catalog } from '#lib/catalog/catalog-factory.ts';
import type { ComputedEntry } from '#lib/collections/collections-types.ts';
import type { LocationPoint } from '#lib/collections/locations/locations-data.ts';
import type { MapBbox } from '#lib/map/map-bounds.ts';

import { atlasRegionId, mapBacklinkDistanceLimitKm } from '#constants.ts';
import { getCatalog } from '#lib/catalog/catalog-data.ts';
import { getLocationsCollection } from '#lib/collections/locations/locations-data.ts';
import { getObjectiveLocations } from '#lib/collections/locations/locations-subsets.ts';
import { getRegionsCollection, getRegionsTree } from '#lib/collections/regions/regions-data.ts';
import { getMapBacklinksByRowId } from '#lib/map/map-backlinks.ts';
import { getBoundsWithoutOutliers, getNaturalBounds } from '#lib/map/map-bounds.ts';
import { getMapThemeIndexById } from '#lib/map/map-entry-rules.ts';
import {
	getGlobalMapRule,
	getLocationFeatureIds,
	getLocationFeatures,
	getLocationsMapPopupData,
	getLocationsMapSourceData,
	getRegionMapRule,
} from '#lib/map/map-locations.ts';
import { buildMapScopes, getMapScopeKey } from '#lib/map/map-scopes.ts';
import { getBasePath } from '#lib/utils/routing.ts';

export type MapDatasetName = 'objectives' | 'shared';

interface MapDataset {
	directory: Array<MapSourceItem>;
	payloadBase: MapPayloadBase;
	payloads: Map<string, string>;
}

interface MapDatasetContext {
	backlinksOf: Catalog['backlinksOf'];
	isPrivate?: boolean | undefined;
	ordinalById: ReadonlyMap<string, number>;
	prefix: string;
	themeIndexById: ReadonlyMap<string, number>;
}

interface FeatureLocation {
	location: ComputedEntry<'locations'>;
	point: LocationPoint | undefined;
}

interface MapDirectoryData {
	atlasRows: Array<MapSourceItem>;
	atlasRule: MapFeaturesRule;
	boundsByRootId: Map<string, MapBbox>;
	datasets: Record<MapDatasetName, MapDataset>;
	divisionUrlById: Map<string, string>;
	globalRule: MapFeaturesRule;
	mapScopeByKey: Map<string, MapScope>;
	payloads: Map<string, string>;
}

// No hidden-location filtering needed: only ids present in the (already filtered) source data are looked up
function buildLocationByFeatureId(
	locations: Array<ComputedEntry<'locations'>>,
): Map<string, FeatureLocation> {
	const locationByFeatureId = new Map<string, FeatureLocation>();

	for (const location of locations) {
		const points = [location.data.geometry].flat();

		for (const [index, featureId] of getLocationFeatureIds(location).entries()) {
			locationByFeatureId.set(featureId, { location, point: points[index] });
		}
	}

	return locationByFeatureId;
}

function getFirstRowIdByEntryId(locations: Array<ComputedEntry<'locations'>>) {
	const firstRowIdByEntryId = new Map<string, string>();

	for (const entry of locations) {
		const [rowId] = getLocationFeatureIds(entry);

		if (rowId) firstRowIdByEntryId.set(entry.id, rowId);
	}

	return firstRowIdByEntryId;
}

function getMembershipIndices(
	references: ReadonlyArray<{ id: string }>,
	indexById: ReadonlyMap<string, number>,
): Array<number> {
	return R.pipe(
		references,
		R.map((reference) => indexById.get(reference.id)),
		R.filter(R.isNonNullish),
		R.unique(),
		R.sortBy(R.identity()),
	);
}

function getMemberships(
	featureLocation: FeatureLocation | undefined,
	{ ordinalById, themeIndexById }: Pick<MapDatasetContext, 'ordinalById' | 'themeIndexById'>,
) {
	if (!featureLocation) return {};

	const { location, point } = featureLocation;
	const themes = point?.themes ?? location.data.themes ?? [];
	const regionOrdinals = getMembershipIndices(location.data.regions, ordinalById);
	const themeIndices = getMembershipIndices(themes, themeIndexById);

	return {
		...(regionOrdinals.length > 0 ? { regionOrdinals } : {}),
		...(themeIndices.length > 0 ? { themeIndices } : {}),
	};
}

function assertDerivedUrl({ properties: { id, url } }: MapSourceItem) {
	const derivedUrl = getMapRowUrl(id);

	if (derivedUrl === url) return;

	throw new Error(
		`Location "${id}" routes to ${url ?? 'no url'} but the map directory derives ${derivedUrl}`,
	);
}

function buildMapDataset(
	locations: Array<ComputedEntry<'locations'>>,
	{ backlinksOf, isPrivate, ordinalById, prefix, themeIndexById }: MapDatasetContext,
) {
	const features = getLocationFeatures(locations, { includeHidden: isPrivate });
	const sourceData = getLocationsMapSourceData(features);
	const popupData = getLocationsMapPopupData(features);
	const backlinksByRowId = getMapBacklinksByRowId(sourceData, {
		backlinksOf,
		distanceLimit: mapBacklinkDistanceLimitKm,
		firstRowIdByEntryId: getFirstRowIdByEntryId(locations),
	});

	const locationByFeatureId = buildLocationByFeatureId(locations);

	const enrichedSourceData = sourceData.map((sourceItem) => {
		const id = sourceItem.properties.id;

		assertDerivedUrl(sourceItem);

		return {
			...sourceItem,
			properties: {
				...(isPrivate ? sourceItem.properties : R.omit(sourceItem.properties, ['objective'])),
				...getMemberships(locationByFeatureId.get(id), { ordinalById, themeIndexById }),
				backlinks: backlinksByRowId.get(id),
			},
		} satisfies MapSourceItem;
	});

	return { ...buildMapDirectory({ popupData, prefix, sourceData: enrichedSourceData }), prefix };
}

async function readDivisionMask(regionId: string, divisionsPath: string) {
	const filePath = path.join(divisionsPath, `${regionId}.json`);

	try {
		return await readFile(filePath, 'utf8');
	} catch (error) {
		throw new Error(
			`Region "${regionId}" names a Division but ${filePath} is missing; run \`pnpm map-divisions\``,
			{ cause: error },
		);
	}
}

async function readDivisionMasks(regions: Array<ComputedEntry<'regions'>>) {
	const { divisionsPath } = getCachePaths(path.resolve(CUSTOM_CACHE_PATH));
	const shownRegions = regions.filter((entry) => entry.data.divisionId && !entry.data.hideDivision);

	const bodies = await Promise.all(
		shownRegions.map(async (entry) => {
			const body = await readDivisionMask(entry.id, divisionsPath);

			MapDivisionMaskSchema.parse(JSON.parse(body));

			return [entry.id, body] as const;
		}),
	);

	return new Map(bodies);
}

function getDivisionPayloadId(regionId: string) {
	return `divisions/${regionId}`;
}

function withVersion({
	directory,
	payloads,
	prefix,
}: Omit<MapDataset, 'payloadBase'> & { prefix: string }): MapDataset {
	const payloadBase = {
		path: getBasePath('api/map'),
		prefix,
		version: hashMapPayloads(payloads),
	};

	return { directory, payloadBase, payloads };
}

export const getMapDirectoryData = pMemoize(async (): Promise<MapDirectoryData> => {
	const { entries: locations } = await getLocationsCollection();
	const { entries: regions } = await getRegionsCollection();
	const regionsTree = await getRegionsTree();
	const themeIndexById = await getMapThemeIndexById();
	const objectiveLocations = await getObjectiveLocations();
	const catalog = await getCatalog();

	const context = {
		backlinksOf: catalog.backlinksOf,
		ordinalById: regionsTree.ordinalById,
		themeIndexById,
	};

	const objectives = buildMapDataset(objectiveLocations, {
		...context,
		isPrivate: true,
		prefix: 'objectives/',
	});
	const shared = buildMapDataset(locations, { ...context, prefix: '' });
	const atlasRule = getRegionMapRule(regionsTree.intervalById, atlasRegionId);
	const globalRule = getGlobalMapRule(regionsTree.intervalById, regionsTree.roots);
	const boundsByRootId = new Map(
		regionsTree.roots.flatMap((rootId) => {
			const rootRule = getRegionMapRule(regionsTree.intervalById, rootId);
			const rootRows = selectMapRows(shared.directory, rootRule);

			if (rootRows.length === 0) return [];

			const rootBounds = getBoundsWithoutOutliers(rootRows) ?? getNaturalBounds(rootRows);

			return [[rootId, rootBounds] as const];
		}),
	);
	const atlasRows = selectMapRows(shared.directory, atlasRule);
	const mapScopes = await buildMapScopes(atlasRows);
	const divisionMaskById = await readDivisionMasks(regions);

	shared.payloads.set(
		getMapPayloadId(shared.prefix, mapPayloadName.scopes),
		JSON.stringify(mapScopes.flatMap(({ row }) => (row ? [row] : []))),
	);

	const datasets = {
		objectives: withVersion(objectives),
		shared: withVersion(shared),
	};
	const divisionPayloads = new Map(
		[...divisionMaskById].map(([id, body]) => [getDivisionPayloadId(id), body]),
	);
	const divisionUrlById = new Map(
		[...divisionMaskById].map(([id, body]) => {
			const payloadId = getDivisionPayloadId(id);
			const version = hashMapPayloads(new Map([[payloadId, body]]));

			return [id, getMapPayloadUrl({ ...datasets.shared.payloadBase, version }, payloadId)];
		}),
	);
	const mapScopeByKey = new Map(
		mapScopes.map(({ entry, scope }) => {
			const apiDivisionUrl =
				entry.collection === 'regions' ? divisionUrlById.get(entry.id) : undefined;

			return [getMapScopeKey(entry), apiDivisionUrl ? { ...scope, apiDivisionUrl } : scope];
		}),
	);
	const payloads = new Map([
		...datasets.objectives.payloads,
		...datasets.shared.payloads,
		...divisionPayloads,
	]);

	return {
		atlasRows,
		atlasRule,
		boundsByRootId,
		datasets,
		divisionUrlById,
		globalRule,
		mapScopeByKey,
		payloads,
	};
});
