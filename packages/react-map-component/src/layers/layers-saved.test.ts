import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { defaultMapFilter } from '#data/data-filter.ts';
import { savedDataLayer, savedRasterLayer } from '#layers/layers-saved.ts';
import { mapDataLayerStorageKeyPrefix, mapRasterStorageKeyPrefix } from '#lib/constants.ts';
import { storeSavedFields, stubStorage } from '#lib/storage-test-utils.ts';
import { savedFilter } from '#store/store-saved-filter.ts';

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
	storeSavedFields(`${mapRasterStorageKeyPrefix}atlas`, state);

	return savedRasterLayer.read('atlas');
}

function readStoredDataLayer(state: object) {
	storeSavedFields(`${mapDataLayerStorageKeyPrefix}atlas`, state);

	return savedDataLayer.read('atlas');
}

beforeEach(() => {
	stubStorage();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

test('the filter and both layers are saved apart', () => {
	const filter = { ...defaultMapFilter, rating: 3 };

	savedRasterLayer.write('atlas', raster);
	savedDataLayer.write('atlas', dataLayer);
	savedFilter.write('atlas', filter);

	expect(savedRasterLayer.read('atlas')).toEqual(raster);
	expect(savedDataLayer.read('atlas')).toEqual(dataLayer);
	expect(savedFilter.read('atlas')).toEqual(filter);
});

describe('savedRasterLayer', () => {
	test('returns every choice saved under the same map id only', () => {
		savedRasterLayer.write('atlas', raster);

		expect(savedRasterLayer.read('atlas')).toEqual(raster);
		expect(savedRasterLayer.read('objectives')).toBeUndefined();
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

describe('savedDataLayer', () => {
	test('returns every choice saved under the same map id only', () => {
		savedDataLayer.write('atlas', dataLayer);

		expect(savedDataLayer.read('atlas')).toEqual(dataLayer);
		expect(savedDataLayer.read('objectives')).toBeUndefined();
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
