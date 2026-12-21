import { formatCoordinates } from '@spectralcodex/shared/coordinates';
import { describe, expect, test } from 'vitest';

import { parseCoordinates } from '#lib/coordinates.ts';

const lighthouse = { lat: 24.159796, lng: 120.114078 };

describe('parseCoordinates', () => {
	test('reads back what the map copies', () => {
		expect(parseCoordinates(formatCoordinates(lighthouse))).toEqual(lighthouse);
		expect(parseCoordinates('24.667060836355397, 121.82284771070846')).toEqual({
			lat: 24.667060836355397,
			lng: 121.82284771070846,
		});
	});

	test('a first number past 90 is a longitude, as in frontmatter', () => {
		expect(parseCoordinates('[120.114078, 24.159796]')).toEqual(lighthouse);
		expect(parseCoordinates('120.114078,24.159796')).toEqual(lighthouse);
	});

	test('takes latitude first when either order would do', () => {
		expect(parseCoordinates('51.5, -0.12')).toEqual({ lat: 51.5, lng: -0.12 });
	});

	test('a space can stand in for the comma', () => {
		expect(parseCoordinates('24.159796 120.114078')).toEqual(lighthouse);
		expect(parseCoordinates('24.159796\t120.114078')).toEqual(lighthouse);
	});

	test('ignores stray space', () => {
		expect(parseCoordinates(' [ 24.159796 , 120.114078 ] \n')).toEqual(lighthouse);
	});

	test.each([
		`24°09'35.3"N 120°06'50.7"E`,
		`24°09'35.3"N, 120°06'50.7"E`,
		'24°09′35.3″N 120°06′50.7″E',
		'24° 9’ 35.3” n 120° 6’ 50.7” e',
		`120°06'50.7"E 24°09'35.3"N`,
	])('reads degrees, minutes and seconds in either order: %s', (text) => {
		const coordinates = parseCoordinates(text);

		expect(coordinates?.lat).toBeCloseTo(24.159806, 6);
		expect(coordinates?.lng).toBeCloseTo(120.114083, 6);
	});

	test('reads decimal degrees with a hemisphere, as Wikipedia writes them', () => {
		expect(parseCoordinates('24.159796°N 120.114078°E')).toEqual(lighthouse);
	});

	test('reads degrees with no seconds or no minutes, and turns south and west negative', () => {
		expect(parseCoordinates(`33°30'S 70°45'W`)).toEqual({ lat: -33.5, lng: -70.75 });
		expect(parseCoordinates('33°S 70°W')).toEqual({ lat: -33, lng: -70 });
	});

	test.each([
		`24°09'35.3" 120°06'50.7"`,
		`24°09'35.3"N`,
		`24°09'35.3"N 25°06'50.7"N`,
		`24°60'00"N 120°06'50"E`,
		`24°09'60"N 120°06'50"E`,
		`91°00'00"N 120°06'50"E`,
		`24 09 35 N 120 06 50 E`,
	])('refuses incomplete or impossible degrees: %s', (text) => {
		expect(parseCoordinates(text)).toBeUndefined();
	});

	test.each([
		'',
		'24.159796',
		'24.159796,',
		'24, 120',
		'7, 11',
		'120.5, 121.5',
		'24.5, 181.5',
		'1920 1945',
		'24.1, 120.1, 5.5',
		'24.1 120.1 5.5',
		'Temple 24.1, 120.1',
	])('leaves %j to the ordinary search', (text) => {
		expect(parseCoordinates(text)).toBeUndefined();
	});
});
