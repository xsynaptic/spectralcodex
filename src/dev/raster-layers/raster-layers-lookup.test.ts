import type { RasterLayerDefinition } from '@spectralcodex/shared/schemas';

import { expect, test } from 'vitest';

import { findTiles, getLayersInView } from '#dev/raster-layers/raster-layers-lookup.ts';

const survey: RasterLayerDefinition = {
	areas: [
		{
			bounds: [0, 0, 1, 1],
			editions: [
				{ id: 'a', year: 1950 },
				{ id: 'b', year: 1970 },
			],
		},
		{ bounds: [1, 0, 2, 1], editions: [{ id: 'b', note: 'Reprint', year: 1970 }] },
	],
	attribution: 'Survey Office',
	id: 'survey',
	keepBlankTiles: true,
	label: 'Survey',
	maxZoom: 10,
	minZoom: 5,
	tileUrl: 'https://tiles.test/{edition}/{z}/{y}/{x}',
	tooltip: 'Survey maps',
};

test('lists every year in view, and the one nearest the chosen year at the center', () => {
	const [layer] = getLayersInView([survey], [0.5, 0.2, 2.5, 0.8], 1950);

	expect(layer).toMatchObject({
		center: { note: 'Reprint', year: 1970 },
		tileUrl: '/dev/raster-layers/survey/1950/{z}/{x}/{y}',
		years: [
			{ isPartial: true, year: 1950 },
			{ isPartial: false, year: 1970 },
		],
	});
});

test('shows the oldest year in view until one is chosen', () => {
	const [layer] = getLayersInView([survey], [1.2, 0.2, 1.8, 0.8]);

	expect(layer?.tileUrl).toBe('/dev/raster-layers/survey/1970/{z}/{x}/{y}');
});

test('leaves out a layer with nothing in view', () => {
	expect(getLayersInView([survey], [5, 5, 6, 6], 1950)).toEqual([]);
});

test('asks for the nearest year of every area under a tile, nearest first', () => {
	expect(findTiles([survey], '/survey/1952/7/64/63')?.map(({ url }) => url)).toEqual([
		'https://tiles.test/a/7/63/64',
		'https://tiles.test/b/7/63/64',
	]);
});

test('asks for nothing where the layer has no imagery', () => {
	expect(findTiles([survey], '/survey/1950/7/0/0')).toEqual([]);
});

test.each(['/survey/1950/11/1024/1023', '/other/1950/7/64/63', '/survey/../7/64/63'])(
	'finds no tile at %s',
	(pathname) => {
		expect(findTiles([survey], pathname)).toBeUndefined();
	},
);
