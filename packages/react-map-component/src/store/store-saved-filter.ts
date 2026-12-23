import * as R from 'remeda';

import type { MapFilter } from '#data/data-filter.ts';

import { defaultMapFilter, mapFilterLevels, mapFilterStatusOptions } from '#data/data-filter.ts';
import { mapFilterStorageKeyPrefix } from '#lib/constants.ts';
import { createSavedState } from '#lib/saved-state.ts';

const statuses = mapFilterStatusOptions.map(({ status }) => status);

function parseLevel(value: unknown, defaultLevel: number) {
	return R.isIncludedIn(value, mapFilterLevels) ? value : defaultLevel;
}

function parseShownStatuses(value: unknown): MapFilter['shownStatuses'] {
	if (!Array.isArray(value)) return defaultMapFilter.shownStatuses;

	return value.filter((status: unknown) => R.isIncludedIn(status, statuses));
}

export const savedFilter = createSavedState<MapFilter>({
	parse: ({ objective, precision, rating, shownStatuses }) => ({
		objective: parseLevel(objective, defaultMapFilter.objective),
		precision: parseLevel(precision, defaultMapFilter.precision),
		rating: parseLevel(rating, defaultMapFilter.rating),
		shownStatuses: parseShownStatuses(shownStatuses),
	}),
	prefix: mapFilterStorageKeyPrefix,
});
