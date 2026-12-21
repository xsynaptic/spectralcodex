import { expect, test } from 'vitest';

import type { Grid } from '#data-layers/grid.ts';

import { visitCells } from '#data-layers/grid.ts';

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

test('leaves out the cells of a hole', () => {
	const cells: Array<number> = [];

	visitCells(grid, [getSquare(120, 24, 0.04), getSquare(120.01, 23.99, 0.02)], (cell) => {
		cells.push(cell);
	});

	expect(cells).toEqual([0, 1, 2, 3, 6, 9, 12, 15, 18, 19, 20, 21]);
});
