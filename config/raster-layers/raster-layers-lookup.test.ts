import type { RasterLayerDefinition } from '@spectralcodex/shared/schemas';

import { expect, test } from 'vitest';

import { findTiles, getLayersInView } from '#config/raster-layers/raster-layers-lookup.ts';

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
	const [layer] = getLayersInView([survey], [0.5, 0.2, 2.5, 0.8]);

	expect(layer).toMatchObject({
		tileUrl: '/dev/raster-layers/survey/{year}/{z}/{x}/{y}',
		years: [
			{ label: '1950s', year: 1950 },
			{ label: '1970', year: 1970 },
		],
	});
});

function getYearsOf(areas: Array<Array<string>>) {
	const [layer] = getLayersInView(
		[
			{
				...survey,
				areas: areas.map((ids) => ({
					bounds: [0, 0, 1, 1],
					editions: ids.map((id) => ({
						id,
						note: id,
						tileSet: id,
						year: 1945,
						yearLabel: '1945',
					})),
				})),
			},
		],
		[0, 0, 1, 1],
	);

	return layer?.years;
}

test('letters the photos of one year that overlap, in the order of their IDs', () => {
	expect(getYearsOf([['town', 'county'], ['town'], ['town', 'port']])).toEqual([
		{ id: 'county', label: '1945 A', tooltip: 'county [county]', year: 1945 },
		{ id: 'port', label: '1945 B', tooltip: 'port [port]', year: 1945 },
		{ id: 'town', label: '1945 C', tooltip: 'town [town]', year: 1945 },
	]);
});

test('keeps one tile for a year whose sheets only sit side by side', () => {
	expect(getYearsOf([['north'], ['south']])).toEqual([
		{ label: '1945', tooltip: 'north [north]\nsouth [south]', year: 1945 },
	]);
});

test('gives no letter to a sheet that overlaps nothing in a year that is split', () => {
	expect(getYearsOf([['town', 'county'], ['island']])?.map(({ id }) => id)).toEqual([
		'county',
		'town',
	]);
});

test('leaves out a layer with nothing in view', () => {
	expect(getLayersInView([survey], [5, 5, 6, 6])).toEqual([]);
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
		'https://county.test/b-7-64-63',
		'https://town.test/a-7-64-63',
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

test('puts the photo that was picked on top of the others from its year', () => {
	const [area] = survey.areas;
	const photos = ['a', 'b', 'c'].map((id) => ({ ...area!.editions[0]!, id }));
	const definition = { ...survey, areas: [{ ...area!, editions: photos }] };

	expect(
		findTiles([definition], '/survey/1950/7/64/63', 'c')?.map(({ edition }) => edition.id),
	).toEqual(['c', 'a', 'b']);
});

test('asks for an edition only where its outline reaches, given in pixels of the tile', () => {
	const trimmed = {
		...survey,
		areas: [
			{
				bounds: [-180, -85, 180, 85] satisfies [number, number, number, number],
				editions: [{ id: 'b', note: 'Reprint', tileSet: 'b', year: 1970, yearLabel: '1970' }],
			},
		],
		editionOutlines: {
			b: [
				[0, 0],
				[90, 0],
				[90, 66],
				[0, 66],
			] satisfies Array<[number, number]>,
		},
		minZoom: 0,
	};

	const [tile] = findTiles([trimmed], '/survey/1970/1/1/0') ?? [];

	expect(tile?.outline?.[0]).toEqual({ x: 0, y: 256 });
	expect(tile?.outline?.[1]?.x).toBe(128);
	expect(findTiles([trimmed], '/survey/1970/1/0/0')).toEqual([]);
});

test('gives no address to an edition without a tile set, nor to its wider tiles', () => {
	const scanned = {
		...survey,
		areas: [
			{
				bounds: [-180, -85, 180, 85] satisfies [number, number, number, number],
				editions: [{ id: 'scan', note: 'Scan', year: 1929, yearLabel: '1929' }],
			},
		],
		fillsFromWiderZoom: true,
		minZoom: 0,
	};
	const [tile] = findTiles([scanned], '/survey/1929/2/1/1') ?? [];

	expect(tile?.path).toBe('survey/scan/2/1/1');
	expect([tile, ...(tile?.widerTiles ?? [])].map((address) => address?.url)).toEqual([
		undefined,
		undefined,
		undefined,
	]);
});
