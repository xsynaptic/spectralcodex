import { describe, expect, test, vi } from 'vitest';
import { z } from 'zod';

import { locations } from '#lib/collections/locations/locations-config.ts';

vi.mock('astro:content', () => ({
	defineCollection: (config: unknown) => config,
	reference: (collection: string) => z.string().transform((id) => ({ collection, id })),
}));
vi.mock('#lib/collections/collections-lastmod.ts', () => ({ withSitemapLastmod: vi.fn() }));
vi.mock('#lib/collections/collections-loader.ts', () => ({ createEntryGlobLoader: vi.fn() }));

const coordinates = [121.42, 23.65];

function parseLocation(data: Record<string, unknown>) {
	const { schema } = locations;

	if (!(schema instanceof z.ZodType)) throw new TypeError('Expected a Zod schema');

	return schema.safeParse({
		category: 'factory',
		dateCreated: new Date('2024-02-10'),
		entryQuality: 1,
		precision: 5,
		rating: 4,
		regions: ['guangfu'],
		status: 'converted',
		title: 'Sugar Factory',
		...data,
	});
}

function getIssues(data: Record<string, unknown>) {
	return parseLocation(data).error?.issues.map(({ message, path }) => ({ message, path }));
}

describe('the locations schema', () => {
	test('resolves Point Themes into the Location and its Points', () => {
		const sugar = { collection: 'themes', id: 'sugar' };
		const theaters = { collection: 'themes', id: 'theaters' };

		expect(
			parseLocation({
				geometry: [
					{ coordinates, title: 'Office' },
					{ coordinates, themes: ['theaters'], title: 'Cinema' },
				],
				themes: ['sugar'],
			}).data,
		).toMatchObject({
			geometry: [{ themes: [sugar] }, { themes: [sugar, theaters] }],
			themes: [sugar, theaters],
		});
	});

	test('reports a Theme on both the Location and a Point at that Theme', () => {
		expect(
			getIssues({
				geometry: [
					{ coordinates, title: 'Office' },
					{ coordinates, themes: ['theaters'], title: 'Cinema' },
				],
				themes: ['theaters'],
			}),
		).toEqual([
			{
				message: expect.stringContaining('"Cinema"') as string,
				path: ['geometry', 1, 'themes', 0],
			},
		]);
	});

	test.each([
		['an object', { coordinates, themes: ['theaters'] }],
		['a list of one', [{ coordinates, themes: ['theaters'] }]],
	])('says where the Themes of a single Point go, written as %s', (_label, geometry) => {
		expect(getIssues({ geometry })).toEqual([
			{
				message: expect.stringContaining('on the Location, not the Point') as string,
				path: ['geometry'],
			},
		]);
	});
});
