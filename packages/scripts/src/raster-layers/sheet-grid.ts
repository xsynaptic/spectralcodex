import type { Bounds } from '@spectralcodex/shared/map-tiles';

import * as R from 'remeda';

export interface Sheet {
	bounds: Bounds;
	id: string;
}

export const coverageBounds: Bounds = [119.3, 21.88, 122.02, 25.32];

const sheetsPerDegree = 40;
const sheetsPerBlock = 20;
const sheetsPerQuadrant = 10;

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

export function getMountainSheetId(sheetId: string) {
	const cell = Number(sheetId.slice(5)) - 1;
	const row = Math.floor(cell / sheetsPerQuadrant / 2);
	const column = Math.floor((cell % sheetsPerQuadrant) / 2);
	const mountainCell = row * (sheetsPerQuadrant / 2) + column + 1;

	return `${sheetId.slice(0, 5)}${String(mountainCell).padStart(2, '0')}`;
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
