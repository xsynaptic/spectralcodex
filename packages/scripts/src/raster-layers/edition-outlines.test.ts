import type { RasterArea, RasterLayerDefinition } from '@spectralcodex/shared/schemas';

import { expect, test } from 'vitest';

import { applyEditionOutlines } from '#raster-layers/edition-outlines.ts';

function getArea(bounds: RasterArea['bounds'], ids: Array<string>): RasterArea {
	return {
		bounds,
		editions: ids.map((id) => ({ id, note: id, tileSet: id, year: 1948, yearLabel: '1948' })),
	};
}

const layer: RasterLayerDefinition = {
	areas: [
		getArea([120, 23, 121, 24], ['town', 'county']),
		getArea([121, 23, 122, 24], ['town', 'county']),
		getArea([122, 23, 123, 24], ['town']),
	],
	attribution: '',
	id: 'photos',
	label: 'Photos',
	maxZoom: 19,
	minZoom: 12,
	tileUrl: '',
	tooltip: '',
};

const townCorners: Array<[number, number]> = [
	[23.2, 120.2],
	[23.8, 120.2],
	[23.8, 120.8],
	[23.2, 120.8],
];

test('lists an edition only where its outline reaches', () => {
	const { areas, editionOutlines } = applyEditionOutlines(layer, { photos: { town: townCorners } });

	expect(areas.map(({ editions }) => editions.map(({ id }) => id))).toEqual([
		['town', 'county'],
		['county'],
	]);
	expect(editionOutlines?.town?.[0]).toEqual([120.2, 23.2]);
});

test('rejects an edition the layer does not have', () => {
	expect(() => applyEditionOutlines(layer, { photos: { village: townCorners } })).toThrow(
		'village',
	);
});
