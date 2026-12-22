import type { MapSourceItem } from '@spectralcodex/map-codec';
import type { LocationStatus } from '@spectralcodex/shared/map';

import { createRuleTest, selectMapRows } from '@spectralcodex/map-codec';
import { locationStatusOrder, LocationStatusRecords } from '@spectralcodex/shared/map';

import type { MapFeaturesRule } from '#lib/types.ts';

export interface MapFilter {
	objective: number;
	precision: number;
	rating: number;
	shownStatuses: ReadonlyArray<LocationStatus>;
}

export interface MapFilterStatusOption {
	status: LocationStatus;
	title: string;
	titleZh: string;
}

export const mapFilterStatusOptions: ReadonlyArray<MapFilterStatusOption> = locationStatusOrder.map(
	(status) => {
		const { title, title_zh: titleZh } = LocationStatusRecords[status];

		return { status, title, titleZh };
	},
);

export const mapFilterLevels = [1, 2, 3, 4, 5] as const;

// No shown Status means every Status is shown
export const defaultMapFilter: MapFilter = {
	objective: 1,
	precision: 5,
	rating: 1,
	shownStatuses: [],
};

export function toggleShownStatus(
	shownStatuses: MapFilter['shownStatuses'],
	status: LocationStatus,
): MapFilter['shownStatuses'] {
	if (shownStatuses.includes(status)) return shownStatuses.filter((shown) => shown !== status);

	const isEveryStatusShown = shownStatuses.length + 1 === mapFilterStatusOptions.length;

	return isEveryStatusShown ? defaultMapFilter.shownStatuses : [...shownStatuses, status];
}

export function hasActiveFilter(filter: MapFilter) {
	return (
		filter.shownStatuses.length > 0 ||
		filter.rating > defaultMapFilter.rating ||
		filter.objective > defaultMapFilter.objective ||
		filter.precision < defaultMapFilter.precision
	);
}

export interface MapCanvasData {
	filteredCount: number;
	pointCollection: MapRowCollection;
	totalCount: number;
}

export type MapRowCollection = ReturnType<typeof toFeatureCollection>;

interface HiddenTargetQuery {
	scopeRule?: MapFeaturesRule | undefined;
	targetIds: ReadonlyArray<string>;
}

export interface MapFilterState extends MapFilter {
	keptIds?: ReadonlyArray<string>;
}

export function getMapCanvasData(
	items: ReadonlyArray<MapSourceItem>,
	filter: MapFilterState,
	scopeRule?: MapFeaturesRule,
): MapCanvasData {
	const scopeItems = scopeRule ? selectMapRows(items, scopeRule) : items;
	const points = scopeItems.filter((item) => isLocationVisible(item.properties, filter));

	return {
		filteredCount: points.length,
		pointCollection: toFeatureCollection([
			...points,
			...selectKeptOutsideScope(items, filter.keptIds, scopeRule),
		]),
		totalCount: scopeItems.length,
	};
}

function selectKeptOutsideScope(
	items: ReadonlyArray<MapSourceItem>,
	keptIds: ReadonlyArray<string> | undefined,
	scopeRule: MapFeaturesRule | undefined,
) {
	if (!scopeRule || !keptIds?.length) return [];

	const isInScope = createRuleTest(scopeRule);

	return selectMapRows(items, { ids: [...keptIds], type: 'ids' }).filter(
		({ properties }) => !isInScope(properties),
	);
}

function isLocationVisible(
	properties: MapSourceItem['properties'],
	filter: MapFilterState,
): boolean {
	if (filter.keptIds?.includes(properties.id)) return true;
	if (filter.shownStatuses.length > 0 && !filter.shownStatuses.includes(properties.status)) {
		return false;
	}

	if (properties.rating < filter.rating) return false;
	if (properties.precision > filter.precision) return false;
	return properties.objective === undefined || properties.objective >= filter.objective;
}

// A Target is the subject of its page, so neither a Map Filter nor the Scope hides it
export function getHiddenTargetIds(
	items: ReadonlyArray<MapSourceItem>,
	filter: MapFilterState,
	{ scopeRule, targetIds }: HiddenTargetQuery,
): Array<string> {
	if (targetIds.length === 0) return [];

	const isInScope = scopeRule ? createRuleTest(scopeRule) : () => true;

	return selectMapRows(items, { ids: [...targetIds], type: 'ids' })
		.filter(({ properties }) => !isInScope(properties) || !isLocationVisible(properties, filter))
		.map(({ properties }) => properties.id);
}

function toFeatureCollection(items: Array<MapSourceItem>) {
	return { features: items, type: 'FeatureCollection' as const };
}
