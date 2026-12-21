import * as R from 'remeda';

type Bounds = [west: number, south: number, east: number, north: number];

export interface Sheet {
	bounds: Bounds;
	id: string;
}

// The sheet list has nothing for Kinmen or Matsu
export const coverageBounds: Bounds = [119.3, 21.88, 122.02, 25.32];

// Sheets are counted in whole steps of 1/40° so that no edge depends on floating-point rounding
const sheetsPerDegree = 40;
const sheetsPerBlock = 20;
const sheetsPerQuadrant = 10;

// Block 94 18 has its southwest corner at 120.0°E, 22.5°N
const originColumn = 120 * sheetsPerDegree;
const originRow = 22.5 * sheetsPerDegree;
const originBlockColumn = 94;
const originBlockRow = 18;

// The grid follows the TWD67 datum; adding these to a TWD67 position gives its WGS84 one, to within about 40 m
const longitudeShift = 0.0081;
const latitudeShift = -0.0019;

function getQuadrant({ isEast, isNorth }: { isEast: boolean; isNorth: boolean }) {
	if (isNorth) return isEast ? 1 : 4;

	return isEast ? 2 : 3;
}

function getSheetId(column: number, row: number) {
	const blockColumn = Math.floor((column - originColumn) / sheetsPerBlock);
	const blockRow = Math.floor((row - originRow) / sheetsPerBlock);
	const columnInBlock = column - originColumn - blockColumn * sheetsPerBlock;
	const rowFromNorth = sheetsPerBlock - 1 - (row - originRow - blockRow * sheetsPerBlock);
	const quadrant = getQuadrant({
		isEast: columnInBlock >= sheetsPerQuadrant,
		isNorth: rowFromNorth < sheetsPerQuadrant,
	});
	const cell =
		(rowFromNorth % sheetsPerQuadrant) * sheetsPerQuadrant +
		(columnInBlock % sheetsPerQuadrant) +
		1;

	return [
		originBlockColumn + blockColumn,
		originBlockRow + blockRow,
		quadrant,
		String(cell).padStart(3, '0'),
	].join('');
}

function toLongitude(column: number) {
	return R.round(column / sheetsPerDegree + longitudeShift, 6);
}

function toLatitude(row: number) {
	return R.round(row / sheetsPerDegree + latitudeShift, 6);
}

export function getSheetCenter({ bounds }: Pick<Sheet, 'bounds'>) {
	const [west, south, east, north] = bounds;

	return { latitude: (south + north) / 2, longitude: (west + east) / 2 };
}

export function getSheets() {
	const [west, south, east, north] = coverageBounds;
	const sheets: Array<Sheet> = [];
	const firstColumn = Math.floor((west - longitudeShift) * sheetsPerDegree);
	const lastColumn = Math.floor((east - longitudeShift) * sheetsPerDegree);
	const firstRow = Math.floor((south - latitudeShift) * sheetsPerDegree);
	const lastRow = Math.floor((north - latitudeShift) * sheetsPerDegree);

	for (let row = firstRow; row <= lastRow; row++) {
		for (let column = firstColumn; column <= lastColumn; column++) {
			sheets.push({
				bounds: [
					toLongitude(column),
					toLatitude(row),
					toLongitude(column + 1),
					toLatitude(row + 1),
				],
				id: getSheetId(column, row),
			});
		}
	}

	return sheets;
}
