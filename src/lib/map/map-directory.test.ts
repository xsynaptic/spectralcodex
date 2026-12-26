import { selectMapRows } from '@spectralcodex/map-codec';
import { expect, test, vi } from 'vitest';

import { makeEntry } from '#lib/collections/collections-test-utils.ts';
import { resolvePointThemes } from '#lib/collections/locations/locations-point-themes.ts';
import { getMapDirectoryData } from '#lib/map/map-directory.ts';
import { getMapThemeIndexById } from '#lib/map/map-entry-rules.ts';
import { getThemeMapRule } from '#lib/map/map-locations.ts';

const { getCollectionMock } = vi.hoisted(() => ({ getCollectionMock: vi.fn() }));

vi.mock('astro:content', () => ({ getCollection: getCollectionMock }));
vi.mock('astro:env/server', () => ({
	CUSTOM_CACHE_PATH: '.cache',
	IMAGE_BASE_URL: 'https://img.example.com',
}));
vi.mock('#lib/catalog/catalog-data.ts', () => ({
	getCatalog: () => Promise.resolve({ backlinksOf: () => [] }),
}));
vi.mock('#lib/utils/description-data.ts', () => ({ getDescriptionRendered: vi.fn() }));

test('a Point Theme selects only that Point, and a Location Theme selects them all', async () => {
	const factoryData = resolvePointThemes({
		category: 'factory',
		geometry: [
			{ coordinates: [121.42, 23.65], title: 'Office' },
			{ coordinates: [121.43, 23.66], themes: [{ id: 'theaters' }], title: 'Cinema' },
			{ coordinates: [121.44, 23.67], title: 'Chimney' },
		],
		precision: 5,
		rating: 4,
		regions: [{ id: 'taiwan' }],
		status: 'converted',
		themes: [{ id: 'sugar' }],
	});
	const store: Record<string, Array<unknown>> = {
		locations: [
			makeEntry('locations', 'factory', { ...factoryData }),
			makeEntry('locations', 'mill', {
				category: 'factory',
				geometry: { coordinates: [121.45, 23.68] },
				precision: 5,
				rating: 3,
				regions: [{ id: 'taiwan' }],
				status: 'converted',
				themes: [{ id: 'sugar' }],
			}),
		],
		regions: [makeEntry('regions', 'taiwan')],
		themes: [makeEntry('themes', 'sugar'), makeEntry('themes', 'theaters')],
	};

	getCollectionMock.mockImplementation((collection: string) =>
		Promise.resolve(store[collection] ?? []),
	);

	const { atlasRows } = await getMapDirectoryData();
	const themeIndexById = await getMapThemeIndexById();

	function getSelectedIds(themeId: string) {
		return selectMapRows(atlasRows, getThemeMapRule(themeIndexById, themeId)).map(
			({ properties }) => properties.id,
		);
	}

	expect(getSelectedIds('theaters')).toEqual(['factory:1']);
	expect(getSelectedIds('sugar')).toEqual(['factory:0', 'factory:1', 'factory:2', 'mill']);
});
