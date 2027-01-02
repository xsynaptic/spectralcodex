import { describe, expect, test } from 'vitest';

import type { CatalogItem } from '#lib/catalog/catalog-types.ts';

import { getMemberListing } from '#lib/catalog/catalog-utils.ts';
import {
	makeCatalogItemFor,
	makeEntry,
	makeListingLocations,
} from '#lib/collections/collections-test-utils.ts';

const ids = (items: ReadonlyArray<CatalogItem>) => items.map((item) => item.id);

describe('getMemberListing', () => {
	const members = [
		...makeListingLocations(),
		makeEntry('posts', 'post', { entryQuality: 1, imageFeatured: 'image' }),
		makeEntry('posts', 'post-no-image'),
	].map((entry) => makeCatalogItemFor(entry));

	test('cards go to Locations at the floor with an image, plus every Post with one, newest first', () => {
		expect(ids(getMemberListing(members).catalogItemsFiltered)).toStrictEqual(['listed', 'post']);
	});

	test('everything else listed falls to the rest, best first, and unlisted Locations to neither', () => {
		const { catalogItems, catalogItemsCount } = getMemberListing(members);

		expect(ids(catalogItems)).toStrictEqual([
			'post-no-image',
			'no-image',
			'below-floor',
			'geometry-hidden',
		]);
		expect(catalogItemsCount).toBe(4);
	});
});
