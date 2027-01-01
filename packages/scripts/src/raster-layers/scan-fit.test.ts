import { describe, expect, it } from 'vitest';

import { fitScan } from '#raster-layers/scan-fit.ts';

type Position = [x: number, y: number];

const maxStretch = 1.6;

const outline: Array<Position> = [
	[0, 0],
	[1000, 0],
	[1000, 1000],
	[0, 1000],
];

function getControlPoints(middleRow: number) {
	const rows = [
		{ drawn: 100, real: 1 },
		{ drawn: 500, real: middleRow },
		{ drawn: 900, real: 9 },
	];

	return rows.flatMap(({ drawn, real }) =>
		[100, 500, 900].map((x) => ({
			destination: [x, drawn] satisfies Position,
			source: [x / 100, real] satisfies Position,
		})),
	);
}

function getRowHeights(middleRow: number) {
	const fit = fitScan(outline, getControlPoints(middleRow), maxStretch);
	const edges = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((row) => fit.transformForward([5, row])[1]);

	return edges.slice(1).map((edge, index) => edge - (edges[index] ?? 0));
}

describe('fitScan', () => {
	it('passes through every control point of a map drawn close to scale', () => {
		const controlPoints = getControlPoints(5.3);
		const fit = fitScan(outline, controlPoints, maxStretch);

		for (const { destination, source } of controlPoints) {
			const [x, y] = fit.transformForward(source);

			expect(x).toBeCloseTo(destination[0], 3);
			expect(y).toBeCloseTo(destination[1], 3);
		}
	});

	it('keeps a map drawn far from scale within the stretch limit', () => {
		const heights = getRowHeights(8);
		const evenHeight = 100;
		const tolerance = 1.1;

		expect(Math.max(...heights)).toBeLessThan(evenHeight * maxStretch * tolerance);
		expect(Math.min(...heights)).toBeGreaterThan(evenHeight / maxStretch / tolerance);
	});
});
