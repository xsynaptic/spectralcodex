import type { Position } from 'geojson';

export interface Grid {
	height: number;
	north: number;
	step: number;
	west: number;
	width: number;
}

const earthRadiusKm = 6371.0088;
const kmPerDegree = (earthRadiusKm * Math.PI) / 180;

export function getCellAreas({ height, north, step }: Grid) {
	return Float64Array.from({ length: height }, (_row, row) => {
		const latitude = north - (row + 0.5) * step;

		return (kmPerDegree * step) ** 2 * Math.cos((latitude * Math.PI) / 180);
	});
}

function getCrossings(rings: Array<Array<Position>>, latitude: number) {
	const crossings: Array<number> = [];

	for (const ring of rings as Array<Array<[number, number]>>) {
		let [startX, startY] = ring.at(-1) ?? [0, 0];

		for (const [endX, endY] of ring) {
			if (startY > latitude !== endY > latitude) {
				crossings.push(startX + ((latitude - startY) / (endY - startY)) * (endX - startX));
			}

			[startX, startY] = [endX, endY];
		}
	}

	return crossings.toSorted((a, b) => a - b);
}

export function visitCells(
	{ height, north, step, west, width }: Grid,
	rings: Array<Array<Position>>,
	visit: (cell: number, row: number) => void,
) {
	const latitudes = rings.flat().map(([, latitude = 0]) => latitude);
	const [south, top] = [Math.min(...latitudes), Math.max(...latitudes)];
	const firstRow = Math.max(0, Math.floor((north - top) / step));
	const lastRow = Math.min(height - 1, Math.ceil((north - south) / step));

	for (let row = firstRow; row <= lastRow; row++) {
		const crossings = getCrossings(rings, north - (row + 0.5) * step);

		for (let index = 0; index + 1 < crossings.length; index += 2) {
			const start = Math.max(0, Math.ceil(((crossings[index] ?? 0) - west) / step - 0.5));
			const end = Math.min(width, Math.ceil(((crossings[index + 1] ?? 0) - west) / step - 0.5));

			for (let column = start; column < end; column++) visit(row * width + column, row);
		}
	}
}
