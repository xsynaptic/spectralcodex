import { expect, test } from 'vitest';

import { getSheets } from '#orthophoto-coverage/sheet-grid.ts';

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
