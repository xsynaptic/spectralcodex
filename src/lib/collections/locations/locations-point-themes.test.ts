import { describe, expect, test } from 'vitest';

import {
	getPointThemesIssues,
	resolvePointThemes,
} from '#lib/collections/locations/locations-point-themes.ts';

const sugar = { id: 'sugar' };
const theaters = { id: 'theaters' };
const railways = { id: 'railways' };

describe('resolvePointThemes', () => {
	test('a Location belongs to the Themes of its Points, and each Point to its own and the Location Themes', () => {
		const data = {
			geometry: [
				{ title: 'Office' },
				{ themes: [theaters], title: 'Cinema' },
				{ themes: [railways, theaters], title: 'Station' },
			],
			themes: [sugar],
		};

		expect(resolvePointThemes(data)).toEqual({
			geometry: [
				{ themes: [sugar], title: 'Office' },
				{ themes: [sugar, theaters], title: 'Cinema' },
				{ themes: [sugar, railways, theaters], title: 'Station' },
			],
			themes: [sugar, theaters, railways],
		});
	});

	test('a Point without Themes on a Location without Themes belongs to none', () => {
		const data = { geometry: [{ title: 'Office' }, { themes: [theaters], title: 'Cinema' }] };

		expect(resolvePointThemes(data)).toEqual({
			geometry: [
				{ themes: [], title: 'Office' },
				{ themes: [theaters], title: 'Cinema' },
			],
			themes: [theaters],
		});
	});

	test('returns the data untouched when no Point names a Theme', () => {
		const several = { geometry: [{ title: 'Office' }, { title: 'Cinema' }], themes: [sugar] };
		const single = { geometry: { title: 'Office' }, themes: [sugar] };

		expect(resolvePointThemes(several)).toBe(several);
		expect(resolvePointThemes(single)).toBe(single);
	});
});

describe('getPointThemesIssues', () => {
	test('rejects a Theme named on both the Location and a Point, naming the two', () => {
		const issues = getPointThemesIssues({
			geometry: [{ title: 'Office' }, { themes: [railways, theaters], title: 'Cinema' }],
			themes: [sugar, theaters],
		});

		expect(issues).toHaveLength(1);
		expect(issues[0]?.message).toContain('"theaters"');
		expect(issues[0]?.message).toContain('"Cinema"');
		expect(issues[0]?.path).toEqual(['geometry', 1, 'themes', 1]);
	});

	test('accepts Themes that add to the Location, and Points without any', () => {
		expect(
			getPointThemesIssues({
				geometry: [{ title: 'Office' }, { themes: [theaters], title: 'Cinema' }],
				themes: [sugar],
			}),
		).toEqual([]);
		expect(getPointThemesIssues({ geometry: { title: 'Office' }, themes: [sugar] })).toEqual([]);
	});
});
