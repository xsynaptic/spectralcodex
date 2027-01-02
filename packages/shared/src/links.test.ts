import { describe, expect, test } from 'vitest';

import { getLinkUrls } from '#links.ts';

describe('getLinkUrls', () => {
	test('reads both authored link forms', () => {
		expect(getLinkUrls(['https://example.com/a', { url: 'https://example.com/b' }])).toEqual([
			'https://example.com/a',
			'https://example.com/b',
		]);
	});

	test('returns an empty array when links are absent', () => {
		expect(getLinkUrls(undefined)).toEqual([]);
	});
});
