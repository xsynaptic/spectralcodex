import { describe, expect, test } from 'vitest';

import {
	buildResourceAssociation,
	createResourceMatcher,
} from '#lib/collections/resources/resources-association.ts';

function makeContent(
	id: string,
	data: { links?: Array<string | { url: string }>; sources?: Array<object | string> } = {},
) {
	return { data, id };
}

function makeResource(id: string, match?: Array<string> | string) {
	return { data: { match }, id };
}

describe('createResourceMatcher', () => {
	const broad = makeResource('broad', 'openmuseum.tw');
	const narrow = makeResource('narrow', ['unrelated.example.org', 'tfai.openmuseum.tw']);

	test.each([
		['broad first', [broad, narrow]],
		['narrow first', [narrow, broad]],
	])('prefers the most specific pattern, %s', (_, resources) => {
		const matchResource = createResourceMatcher(resources);

		expect(matchResource('https://tfai.openmuseum.tw/muse/1')?.id).toBe('narrow');
		expect(matchResource('https://openmuseum.tw/muse/1')?.id).toBe('broad');
		expect(matchResource('https://example.com/')).toBeUndefined();
	});

	test('finds an address inside an archived link', () => {
		const matchResource = createResourceMatcher([broad]);

		expect(matchResource('https://web.archive.org/web/2020/https://openmuseum.tw/')?.id).toBe(
			'broad',
		);
	});
});

describe('buildResourceAssociation', () => {
	test('credits a link to the most specific resource only', () => {
		const association = buildResourceAssociation(
			[makeResource('broad', 'openmuseum.tw'), makeResource('narrow', 'tfai.openmuseum.tw')],
			[makeContent('some-place', { links: ['https://tfai.openmuseum.tw/muse/1'] })],
			[],
		);

		expect(association.locationIdsByResourceId.get('narrow')).toEqual(['some-place']);
		expect(association.locationIdsByResourceId.get('broad')).toEqual([]);
	});

	test('one matching link among several is enough', () => {
		const association = buildResourceAssociation(
			[makeResource('taipei-times', 'taipeitimes.com')],
			[
				makeContent('some-place', {
					links: ['https://other.example.org/', 'https://www.taipeitimes.com/News/feat/12345'],
				}),
			],
			[],
		);

		expect(association.locationIdsByResourceId.get('taipei-times')).toEqual(['some-place']);
	});

	test('associates a string source that exactly matches a resource id, with no match pattern', () => {
		const association = buildResourceAssociation(
			[makeResource('taiwan-in-time')],
			[makeContent('some-place', { sources: ['taiwan-in-time'] })],
			[],
		);

		expect(association.locationIdsByResourceId.get('taiwan-in-time')).toEqual(['some-place']);
	});
});

describe('buildResourceAssociation grouping', () => {
	test('ignores object-form sources', () => {
		const association = buildResourceAssociation(
			[makeResource('taiwan-in-time')],
			[
				makeContent('some-place', {
					sources: [{ resourceType: 'article', title: 'Taiwan in Time' }],
				}),
			],
			[],
		);

		expect(association.locationIdsByResourceId.get('taiwan-in-time')).toEqual([]);
	});

	test('gives an unmatched resource an empty array rather than a missing key', () => {
		const association = buildResourceAssociation(
			[makeResource('unused', 'example.com')],
			[makeContent('some-place', { links: ['https://other.example.org/'] })],
			[makeContent('some-post')],
		);

		expect(association.locationIdsByResourceId.has('unused')).toBe(true);
		expect(association.locationIdsByResourceId.get('unused')).toEqual([]);
		expect(association.postIdsByResourceId.get('unused')).toEqual([]);
	});

	test('preserves content-collection order', () => {
		const links = ['https://www.taipeitimes.com/x'];

		const association = buildResourceAssociation(
			[makeResource('taipei-times', 'taipeitimes.com')],
			[
				makeContent('zeta', { links }),
				makeContent('alpha', { links }),
				makeContent('mu', { links }),
			],
			[],
		);

		expect(association.locationIdsByResourceId.get('taipei-times')).toEqual([
			'zeta',
			'alpha',
			'mu',
		]);
	});

	test('associates one location with every resource it matches', () => {
		const association = buildResourceAssociation(
			[makeResource('taipei-times', 'taipeitimes.com'), makeResource('taiwan-in-time')],
			[
				makeContent('some-place', {
					links: ['https://www.taipeitimes.com/x'],
					sources: ['taiwan-in-time'],
				}),
			],
			[],
		);

		expect(association.locationIdsByResourceId.get('taipei-times')).toEqual(['some-place']);
		expect(association.locationIdsByResourceId.get('taiwan-in-time')).toEqual(['some-place']);
	});

	test('associates posts separately from locations', () => {
		const association = buildResourceAssociation(
			[makeResource('taipei-times', 'taipeitimes.com')],
			[makeContent('some-place', { links: ['https://www.taipeitimes.com/x'] })],
			[makeContent('some-post', { links: ['https://www.taipeitimes.com/y'] })],
		);

		expect(association.locationIdsByResourceId.get('taipei-times')).toEqual(['some-place']);
		expect(association.postIdsByResourceId.get('taipei-times')).toEqual(['some-post']);
	});
});
