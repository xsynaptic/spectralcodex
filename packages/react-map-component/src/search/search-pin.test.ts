import { LngLatBounds } from 'maplibre-gl';
import { describe, expect, test } from 'vitest';

import { searchPin } from '#search/search-pin.ts';

const maxBounds = new LngLatBounds([113, 17, 127, 31]);

describe('searchPin', () => {
	test('coordinates inside the map give one row that leads to them', () => {
		expect(searchPin('[120.114078, 24.159796]', maxBounds)).toEqual([
			expect.objectContaining({
				center: [120.114078, 24.159796],
				title: { text: '24.159796, 120.114078' },
			}),
		]);
	});

	test('coordinates past the pan limits give no row, and a map without limits takes any', () => {
		expect(searchPin('51.5, -0.12', maxBounds)).toEqual([]);
		expect(searchPin('51.5, -0.12', undefined)).toHaveLength(1);
	});

	test('anything else is left to the ordinary search', () => {
		expect(searchPin('temple', maxBounds)).toBeUndefined();
	});
});
