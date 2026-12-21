import { expect, test } from 'vitest';

import { getMountainSheetId, getSheets } from '#raster-layers/sheet-grid.ts';

test.each([
	{ expected: '94182040', latitude: 22.6482, longitude: 120.508 },
	{ expected: '95183031', latitude: 22.6482, longitude: 120.5082 },
	{ expected: '94181091', latitude: 22.7482, longitude: 120.2582 },
	{ expected: '94184100', latitude: 22.7482, longitude: 120.258 },
])('numbers the sheet at $longitude, $latitude', ({ expected, latitude, longitude }) => {
	const matches = getSheets().filter(({ bounds }) => {
		const [west, south, east, north] = bounds;

		return longitude >= west && longitude < east && latitude >= south && latitude < north;
	});

	expect(matches.map(({ id }) => id)).toEqual([expected]);
});

test.each([
	['96213077', '9621319'],
	['96213084', '9621322'],
	['96213093', '9621322'],
	['96213100', '9621325'],
])('finds the mountain sheet around sheet %s', (sheetId, expected) => {
	expect(getMountainSheetId(sheetId)).toBe(expected);
});
