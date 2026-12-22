import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { defaultMapFilter } from '#data/data-filter.ts';
import {
	readSavedDataLayer,
	readSavedRasterLayer,
	writeSavedDataLayer,
	writeSavedRasterLayer,
} from '#layers/layers-saved.ts';
import { mapDataLayerStorageKeyPrefix, mapRasterStorageKeyPrefix } from '#lib/constants.ts';
import { writeSavedState } from '#lib/saved-state.ts';
import { stubStorage } from '#lib/storage-test-utils.ts';
import { readSavedFilter, writeSavedFilter } from '#store/store-saved-filter.ts';

const raster = { isOn: true, layerId: 'aerial', opacity: 0.4, topId: 'photo-1', year: 1945 };
const rasterOff = {
	isOn: false,
	layerId: undefined,
	opacity: 1,
	topId: undefined,
	year: undefined,
};
const dataLayer = { isOn: true, layerId: 'population', opacity: 0 };
const dataLayerOff = { isOn: false, layerId: undefined, opacity: 1 };

function readStoredRasterLayer(state: object) {
	writeSavedState(`${mapRasterStorageKeyPrefix}atlas`, state);

	return readSavedRasterLayer('atlas');
}

function readStoredDataLayer(state: object) {
	writeSavedState(`${mapDataLayerStorageKeyPrefix}atlas`, state);

	return readSavedDataLayer('atlas');
}

beforeEach(() => {
	stubStorage();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

test('the filter and both layers are saved apart', () => {
	const filter = { ...defaultMapFilter, rating: 3 };

	writeSavedRasterLayer('atlas', raster);
	writeSavedDataLayer('atlas', dataLayer);
	writeSavedFilter('atlas', filter);

	expect(readSavedRasterLayer('atlas')).toEqual(raster);
	expect(readSavedDataLayer('atlas')).toEqual(dataLayer);
	expect(readSavedFilter('atlas')).toEqual(filter);
});

describe('readSavedRasterLayer', () => {
	test('returns every choice saved under the same map id only', () => {
		writeSavedRasterLayer('atlas', raster);

		expect(readSavedRasterLayer('atlas')).toEqual(raster);
		expect(readSavedRasterLayer('objectives')).toEqual(rasterOff);
	});

	test('stays off when every value has the wrong type', () => {
		expect(
			readStoredRasterLayer({ isOn: 'true', layerId: 3, opacity: '0.4', topId: {}, year: '1945' }),
		).toEqual(rasterOff);
	});

	test('resets an out-of-range opacity and keeps the rest', () => {
		expect(readStoredRasterLayer({ ...raster, opacity: -0.1 })).toEqual({ ...raster, opacity: 1 });
		expect(readStoredRasterLayer({ ...raster, opacity: 40 })).toEqual({ ...raster, opacity: 1 });
	});
});

describe('readSavedDataLayer', () => {
	test('returns every choice saved under the same map id only', () => {
		writeSavedDataLayer('atlas', dataLayer);

		expect(readSavedDataLayer('atlas')).toEqual(dataLayer);
		expect(readSavedDataLayer('objectives')).toEqual(dataLayerOff);
	});

	test('stays off when every value has the wrong type', () => {
		expect(readStoredDataLayer({ isOn: 1, layerId: ['population'], opacity: [0] })).toEqual(
			dataLayerOff,
		);
	});

	test('resets an out-of-range opacity and keeps the rest', () => {
		expect(readStoredDataLayer({ ...dataLayer, opacity: -0.1 })).toEqual({
			...dataLayer,
			opacity: 1,
		});
		expect(readStoredDataLayer({ ...dataLayer, opacity: 40 })).toEqual({
			...dataLayer,
			opacity: 1,
		});
	});
});
