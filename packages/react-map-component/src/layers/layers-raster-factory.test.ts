import { describe, expect, test } from 'vitest';

import type { RasterLayer } from '#layers/layers-raster-query.ts';

import { getRasterView, rasterNotices } from '#layers/layers-raster-factory.ts';

function makeLayer(id: string, years: RasterLayer['years']): RasterLayer {
	return {
		attribution: 'Survey Office',
		id,
		label: id,
		maxZoom: 16,
		minZoom: 11,
		tileUrl: ['', id, '{year}', '{z}', '{x}', '{y}'].join('/'),
		tooltip: id,
		years,
	};
}

const county = { id: 'county', label: '1945 A', tooltip: '', year: 1945 };
const town = { id: 'town', label: '1945 B', tooltip: '', year: 1945 };
const later = { label: '1975', tooltip: '', year: 1975 };
const aerial = makeLayer('aerial', [county, town, later]);
const topo = makeLayer('topo', [{ label: '1921', tooltip: '', year: 1921 }]);

const choices = { isOn: true, layerId: 'aerial', opacity: 1, topId: undefined, year: 1975 };
const situation = { choices, layers: { data: [topo, aerial], isError: false }, zoom: 14 };

describe('getRasterView', () => {
	test('shows the chosen layer and year', () => {
		expect(getRasterView(situation)).toEqual({
			layer: aerial,
			notice: undefined,
			shownYear: later,
			tileUrl: '/aerial/1975/{z}/{x}/{y}',
		});
	});

	test('while off, keeps the choice for the tiles but draws nothing', () => {
		const view = getRasterView({ ...situation, choices: { ...choices, isOn: false } });

		expect(view.layer).toBe(aerial);
		expect(view.shownYear).toBe(later);
		expect(view.tileUrl).toBeUndefined();
	});

	test('falls back to the first layer in view and keeps asking for the chosen year', () => {
		const view = getRasterView({ ...situation, layers: { data: [topo], isError: false } });

		expect(view.layer).toBe(topo);
		expect(view.tileUrl).toBe('/topo/1975/{z}/{x}/{y}');
	});

	test('marks the nearest year when the chosen one is not listed', () => {
		const view = getRasterView({ ...situation, choices: { ...choices, year: 1968 } });

		expect(view.shownYear).toBe(later);
		expect(view.tileUrl).toBe('/aerial/1968/{z}/{x}/{y}');
	});

	test('marks the picked photo of a lettered year and puts it on top', () => {
		const view = getRasterView({
			...situation,
			choices: { ...choices, topId: 'town', year: 1945 },
		});

		expect(view.shownYear).toBe(town);
		expect(view.tileUrl).toBe('/aerial/1945/{z}/{x}/{y}?top=town');
	});

	test('marks the first photo where the picked one is missing', () => {
		const view = getRasterView({
			...situation,
			choices: { ...choices, topId: 'port', year: 1945 },
		});

		expect(view.shownYear).toBe(county);
	});

	test('offers the first layer and year when nothing was ever chosen', () => {
		const view = getRasterView({
			...situation,
			choices: { ...choices, isOn: false, layerId: undefined, year: undefined },
		});

		expect(view.layer).toBe(topo);
		expect(view.shownYear).toBe(topo.years[0]);
	});

	test.each([
		['the lookup is still loading', { layers: { isError: false } }, undefined],
		['the lookup failed', { layers: { isError: true } }, rasterNotices.lookupFailed],
		['no layer covers the view', { layers: { data: [], isError: false } }, rasterNotices.empty],
		['the map is too far out', { zoom: 9.9 }, rasterNotices.zoomIn],
	])('gives the right notice when %s, on or off', (_case, change, notice) => {
		const offChoices = { ...choices, isOn: false };

		expect(getRasterView({ ...situation, ...change }).notice).toBe(notice);
		expect(getRasterView({ ...situation, ...change, choices: offChoices }).notice).toBe(notice);
	});
});
