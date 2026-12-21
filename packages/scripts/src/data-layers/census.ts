import type { Position } from 'geojson';

import type { Grid } from '#data-layers/grid.ts';

import { getCellAreas, visitCells } from '#data-layers/grid.ts';

export interface Township {
	density: number;
	name: string;
	rings: Array<Array<Position>>;
}

// The census atlas mixed up some city wards that have the same name, which shows when two of them also share a density
function getFaultyTownships(townships: Array<Township>) {
	const groups = Map.groupBy(townships, ({ density, name }) => `${name} ${String(density)}`);

	return new Set([...groups.values()].filter((group) => group.length > 1).flat());
}

export function spreadCensus(grid: Grid, townships: Array<Township>, housing: ArrayLike<number>) {
	const cellAreas = getCellAreas(grid);
	const faulty = getFaultyTownships(townships);
	const densities = new Float64Array(grid.width * grid.height);
	const skipped: Array<string> = [];

	for (const township of townships) {
		let area = 0;
		let totalHousing = 0;

		visitCells(grid, township.rings, (cell, row) => {
			area += cellAreas[row] ?? 0;
			totalHousing += housing[cell] ?? 0;
		});

		if (totalHousing === 0 || faulty.has(township)) {
			skipped.push(township.name);
			continue;
		}

		const peoplePerHousing = (township.density * area) / totalHousing;

		visitCells(grid, township.rings, (cell, row) => {
			densities[cell] = ((housing[cell] ?? 0) * peoplePerHousing) / (cellAreas[row] ?? 1);
		});
	}

	return { densities, skipped };
}
