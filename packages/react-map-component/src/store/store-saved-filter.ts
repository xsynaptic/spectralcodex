import * as R from 'remeda';

import type { MapFilter } from '#data/data-filter.ts';

import { defaultMapFilter, mapFilterLevels, mapFilterStatusOptions } from '#data/data-filter.ts';
import { mapFilterStorageKeyPrefix } from '#lib/constants.ts';
import { readSavedState, writeSavedState } from '#lib/saved-state.ts';

const statuses = mapFilterStatusOptions.map(({ status }) => status);

function getFilterStorageKey(mapId: string) {
	return `${mapFilterStorageKeyPrefix}${mapId}`;
}

function parseLevel(value: unknown, defaultLevel: number) {
	return R.isIncludedIn(value, mapFilterLevels) ? value : defaultLevel;
}

function parseShownStatuses(value: unknown): MapFilter['shownStatuses'] {
	if (!Array.isArray(value)) return defaultMapFilter.shownStatuses;

	return value.filter((status: unknown) => R.isIncludedIn(status, statuses));
}

export function writeSavedFilter(mapId: string | undefined, filter: MapFilter) {
	if (!mapId) return;

	writeSavedState(getFilterStorageKey(mapId), filter);
}

export function readSavedFilter(mapId: string | undefined): MapFilter | undefined {
	if (!mapId) return;

	const saved = readSavedState<MapFilter>(getFilterStorageKey(mapId));

	if (!saved) return;

	return {
		objective: parseLevel(saved.objective, defaultMapFilter.objective),
		precision: parseLevel(saved.precision, defaultMapFilter.precision),
		rating: parseLevel(saved.rating, defaultMapFilter.rating),
		shownStatuses: parseShownStatuses(saved.shownStatuses),
	};
}
