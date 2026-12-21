import { LocationStatusEnum } from '@spectralcodex/shared/map';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { MapFilter } from '#data/data-filter.ts';

import { defaultMapFilter } from '#data/data-filter.ts';
import { mapFilterStorageKeyPrefix } from '#lib/constants.ts';
import { writeSavedState } from '#lib/saved-state.ts';
import { stubStorage } from '#lib/storage-test-utils.ts';
import { readSavedFilter, writeSavedFilter } from '#store/store-saved-filter.ts';

const held: MapFilter = {
	objective: 2,
	precision: 4,
	rating: 3,
	status: [LocationStatusEnum.Vanished, LocationStatusEnum.Abandoned],
};

function readStored(filter: object) {
	writeSavedState(`${mapFilterStorageKeyPrefix}atlas`, filter);

	return readSavedFilter('atlas');
}

beforeEach(() => {
	stubStorage();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('readSavedFilter', () => {
	test('returns the filter saved under the same map id only', () => {
		writeSavedFilter('atlas', held);

		expect(readSavedFilter('atlas')).toEqual(held);
		expect(readSavedFilter('objectives')).toBeUndefined();
	});

	test('drops an unknown Status and keeps the rest', () => {
		expect(
			readStored({ ...held, status: ['demolished', LocationStatusEnum.Abandoned, 3] }),
		).toEqual({ ...held, status: [LocationStatusEnum.Abandoned] });
	});

	test('resets only the levels that are not whole numbers from 1 to 5', () => {
		expect(readStored({ ...held, objective: 0, rating: 6 })).toEqual({
			...held,
			objective: defaultMapFilter.objective,
			rating: defaultMapFilter.rating,
		});
		expect(readStored({ ...held, precision: 2.5 })).toEqual({
			...held,
			precision: defaultMapFilter.precision,
		});
	});

	test('falls back to the default filter when every value has the wrong type', () => {
		expect(
			readStored({ objective: '2', precision: true, rating: [3], status: 'abandoned' }),
		).toEqual(defaultMapFilter);
	});
});
