import { expect, test } from 'vitest';

import { formatCoordinates } from './coordinates.ts';

test('coordinates are written latitude first, to six decimals at most and with no padding', () => {
	expect(formatCoordinates({ lat: 24.667060836355397, lng: 121.82284771070846 })).toBe(
		'24.667061, 121.822848',
	);
	expect(formatCoordinates({ lat: 23.5, lng: -120.1 })).toBe('23.5, -120.1');
});
