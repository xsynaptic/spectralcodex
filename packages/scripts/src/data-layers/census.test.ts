import { expect, test } from 'vitest';

import type { Township } from '#data-layers/census.ts';
import type { Grid } from '#data-layers/grid.ts';

import { spreadCensus } from '#data-layers/census.ts';
import { getCellAreas, visitCells } from '#data-layers/grid.ts';

const grid: Grid = { height: 4, north: 24, step: 0.01, west: 120, width: 6 };

function getSquare(west: number, north: number, size: number) {
	return [
		[west, north],
		[west + size, north],
		[west + size, north - size],
		[west, north - size],
		[west, north],
	];
}

function getPeople(densities: ArrayLike<number>, { rings }: Township) {
	const cellAreas = getCellAreas(grid);
	let people = 0;
	let area = 0;

	visitCells(grid, rings, (cell, row) => {
		people += (densities[cell] ?? 0) * (cellAreas[row] ?? 0);
		area += cellAreas[row] ?? 0;
	});

	return { area, people };
}

test('keeps each township total, however unevenly its housing is spread', () => {
	const west = { density: 500, name: '甲鄉', rings: [getSquare(120, 24, 0.03)] };
	const east = { density: 90, name: '乙鄉', rings: [getSquare(120.03, 24, 0.03)] };
	const housing = Array.from({ length: 24 }, (_value, cell) => (cell % 5 === 0 ? 0 : cell));
	const { densities, skipped } = spreadCensus(grid, [west, east], housing);

	for (const township of [west, east]) {
		const { area, people } = getPeople(densities, township);

		expect(people).toBeCloseTo(township.density * area, 6);
	}

	expect(densities[0]).toBe(0);
	expect(skipped).toEqual([]);
});

test('leaves wards empty when they share a name and a density', () => {
	const wards = [120, 120.03].map((west) => ({
		density: 3672.7,
		name: '東區',
		rings: [getSquare(west, 24, 0.03)],
	}));
	const { densities, skipped } = spreadCensus(
		grid,
		wards,
		Array.from({ length: 24 }, () => 1),
	);

	expect(densities.every((density) => density === 0)).toBe(true);
	expect(skipped).toEqual(['東區', '東區']);
});
