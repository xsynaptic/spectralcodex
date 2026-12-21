import { describe, expect, test } from 'vitest';

import type { RasterLayer, RasterPhoto } from '#layers/layers-raster-query.ts';

import { getRasterCenterUrl, getRasterView, rasterNotices } from '#layers/layers-raster-factory.ts';

function makeLayer(id: string, years: Array<number>): RasterLayer {
	return {
		attribution: 'Survey Office',
		centerUrl: ['', id, '{year}', 'center'].join('/'),
		id,
		label: id,
		maxZoom: 16,
		minZoom: 11,
		tileUrl: ['', id, '{year}', '{z}', '{x}', '{y}'].join('/'),
		tooltip: id,
		years: years.map((year) => ({ isPartial: false, label: `${String(year)}s`, year })),
	};
}

const aerial = makeLayer('aerial', [1945, 1975]);
const topo = makeLayer('topo', [1921, 1989]);
const town: RasterPhoto = { id: 'town', note: 'Town', year: 1945 };
const county: RasterPhoto = { id: 'county', note: 'County', year: 1945 };

const choices = { isOn: true, layerId: 'aerial', opacity: 1, topId: undefined, year: 1945 };
const pending = { isError: false };
const failed = { isError: true };
const situation = {
	choices,
	layers: { data: [topo, aerial], isError: false },
	photos: { data: [town], isError: false },
	zoom: 14,
};

describe('getRasterView', () => {
	test('shows the chosen layer and year, titled by the photo at the center', () => {
		expect(getRasterView(situation)).toEqual({
			notice: 'Town',
			shown: {
				isInRange: true,
				layer: aerial,
				tileUrl: '/aerial/1945/{z}/{x}/{y}',
				topPhoto: town,
				year: 1945,
			},
		});
	});

	test('shows nothing while off, whatever was chosen before', () => {
		const view = getRasterView({ ...situation, choices: { ...choices, isOn: false } });

		expect(view.shown).toBeUndefined();
		expect(view.notice).toBeUndefined();
	});

	test('falls back to the first layer in view and keeps the year', () => {
		const { shown } = getRasterView({
			...situation,
			layers: { data: [topo], isError: false },
		});

		expect(shown?.layer).toBe(topo);
		expect(shown?.tileUrl).toBe('/topo/1945/{z}/{x}/{y}');
	});

	test('names the nearest photo when the layer has no maps from the chosen year', () => {
		const { notice, shown } = getRasterView({
			...situation,
			choices: { ...choices, year: 1960 },
			photos: { data: [{ ...town, year: 1975 }], isError: false },
		});

		expect(notice).toBe('Nearest to 1960: Town');
		expect(shown?.year).toBe(1975);
		expect(shown?.tileUrl).toBe('/aerial/1960/{z}/{x}/{y}');
	});

	test('keeps a listed year pressed when the photo at the center is from another', () => {
		const { notice, shown } = getRasterView({
			...situation,
			photos: { data: [{ ...town, year: 1975 }], isError: false },
		});

		expect(notice).toBe('Nearest to 1945s: Town');
		expect(shown?.year).toBe(1945);
	});

	test('puts the picked photo on top, and leaves the titles to the photo buttons', () => {
		const { notice, shown } = getRasterView({
			...situation,
			choices: { ...choices, topId: 'county' },
			photos: { data: [town, county], isError: false },
		});

		expect(notice).toBe('');
		expect(shown?.topPhoto).toBe(county);
		expect(shown?.tileUrl).toBe('/aerial/1945/{z}/{x}/{y}?top=county');
	});

	test('presses the first photo where the picked one is missing', () => {
		const { shown } = getRasterView({ ...situation, choices: { ...choices, topId: 'county' } });

		expect(shown?.topPhoto).toBe(town);
	});

	test.each([
		['the layers are still loading', { layers: pending }, rasterNotices.loading],
		['the layers could not be looked up', { layers: failed }, rasterNotices.lookupFailed],
		['no layer covers the view', { layers: { data: [], isError: false } }, rasterNotices.empty],
		['the map is too far out', { zoom: 9.9 }, rasterNotices.zoomIn],
		['the photos are still loading', { photos: pending }, rasterNotices.looking],
		['the photos could not be looked up', { photos: failed }, rasterNotices.lookupFailed],
		['the center is blank', { photos: { data: [], isError: false } }, rasterNotices.blank],
	])('says so when %s', (_case, change, notice) => {
		expect(getRasterView({ ...situation, ...change }).notice).toBe(notice);
	});

	test('reports a failed lookup while off too', () => {
		const view = getRasterView({
			...situation,
			choices: { ...choices, isOn: false },
			layers: failed,
		});

		expect(view).toEqual({ notice: rasterNotices.lookupFailed });
	});
});

describe('getRasterCenterUrl', () => {
	test('asks about the chosen layer and year', () => {
		expect(getRasterCenterUrl(situation)).toBe('/aerial/1945/center');
	});

	test('asks for nothing while off or too far out', () => {
		expect(
			getRasterCenterUrl({ ...situation, choices: { ...choices, isOn: false } }),
		).toBeUndefined();
		expect(getRasterCenterUrl({ ...situation, zoom: 9.9 })).toBeUndefined();
	});
});
