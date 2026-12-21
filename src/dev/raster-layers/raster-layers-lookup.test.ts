import type { RasterLayerDefinition } from '@spectralcodex/shared/schemas';

import { expect, test } from 'vitest';

import {
	findCenterTiles,
	findTiles,
	getLayersInView,
} from '#dev/raster-layers/raster-layers-lookup.ts';

const survey: RasterLayerDefinition = {
	areas: [
		{
			bounds: [0, 0, 1, 1],
			editions: [
				{ id: 'a', note: 'First', tileSet: 'a', year: 1950, yearLabel: '1950s' },
				{ id: 'b', note: 'Second', tileSet: 'b', year: 1970, yearLabel: '1970' },
			],
		},
		{
			bounds: [1, 0, 2, 1],
			editions: [{ id: 'b', note: 'Reprint', tileSet: 'b', year: 1970, yearLabel: '1970' }],
		},
	],
	attribution: 'Survey Office',
	id: 'survey',
	label: 'Survey',
	maxZoom: 10,
	minZoom: 5,
	tileUrl: 'https://tiles.test/{tileSet}/{z}/{y}/{x}',
	tooltip: 'Survey maps',
};

test('lists every year in view, with a decade labelled as one', () => {
	const [layer] = getLayersInView([survey], [0.5, 0.2, 2.5, 0.8], 1950);

	expect(layer).toMatchObject({
		centerUrl: '/dev/raster-layers/survey/1950/center',
		tileUrl: '/dev/raster-layers/survey/1950/{z}/{x}/{y}',
		years: [
			{ isPartial: true, label: '1950s', year: 1950 },
			{ isPartial: false, label: '1970', year: 1970 },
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

test('asks for every photo from the nearest year, each at its own address', () => {
	const photos: RasterLayerDefinition = {
		...survey,
		areas: [
			{
				bounds: [0, 0, 1, 1],
				editions: [
					{
						id: 'town',
						note: 'Town',
						tileSet: 'https://town.test/a',
						year: 1950,
						yearLabel: '1950',
					},
					{
						id: 'county',
						note: 'County',
						tileSet: 'https://county.test/b',
						year: 1950,
						yearLabel: '1950',
					},
					{
						id: 'later',
						note: 'Later',
						tileSet: 'https://later.test/c',
						year: 1952,
						yearLabel: '1952',
					},
				],
			},
		],
		tileUrl: '{tileSet}-{z}-{x}-{y}',
	};

	expect(findTiles([photos], '/survey/1951/7/64/63')?.map(({ url }) => url)).toEqual([
		'https://town.test/a-7-64-63',
		'https://county.test/b-7-64-63',
	]);
});

test('finds the part of each wider tile that covers a tile, closest zoom first', () => {
	const [tile] = findTiles([{ ...survey, fillsFromWiderZoom: true }], '/survey/1950/7/64/63') ?? [];

	expect(tile?.widerTiles).toEqual([
		{
			path: 'survey/a/6/32/31',
			region: { height: 128, left: 0, top: 128, width: 128 },
			url: 'https://tiles.test/a/6/31/32',
		},
		{
			path: 'survey/a/5/16/15',
			region: { height: 64, left: 0, top: 192, width: 64 },
			url: 'https://tiles.test/a/5/15/16',
		},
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

test('finds the pixel at the center of the view, in the tiles that the map shows there', () => {
	const position = new URLSearchParams({ latitude: '0', longitude: '1.40625', zoom: '6.2' });
	const center = findCenterTiles([survey], '/survey/1950/center', position);

	expect(center?.pixel).toEqual({ left: 128, top: 0 });
	expect(center?.tiles).toEqual(findTiles([survey], '/survey/1950/7/64/64'));
});

test('finds no center without a position', () => {
	expect(findCenterTiles([survey], '/survey/1950/center', new URLSearchParams())).toBeUndefined();
});

test('puts the photo that was picked on top of the others from its year', () => {
	const [area] = survey.areas;
	const photos = ['a', 'b', 'c'].map((id) => ({ ...area!.editions[0]!, id }));
	const definition = { ...survey, areas: [{ ...area!, editions: photos }] };

	expect(
		findTiles([definition], '/survey/1950/7/64/63', 'c')?.map(({ edition }) => edition.id),
	).toEqual(['c', 'a', 'b']);
});
