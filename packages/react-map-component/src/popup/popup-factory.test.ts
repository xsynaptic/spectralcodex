import { MapPopupOwnField } from '@spectralcodex/map-codec';
import { describe, expect, test } from 'vitest';

import { getPopupImageSrc, getTargetPopupItem } from '#popup/popup-factory.ts';

describe('getTargetPopupItem', () => {
	const item = {
		description: 'desc',
		id: 'a',
		popupImageSources: [{ path: 'a-350x233.webp', width: 350 }],
		precision: 2,
		title: 'Location: Point',
		titleMultilingualLang: 'zh',
		titleMultilingualValue: '寺',
		url: '/location/',
	};

	test('a Point that sets nothing itself keeps only its titles', () => {
		expect(getTargetPopupItem(item)).toEqual({
			description: undefined,
			id: 'a',
			popupImageSources: undefined,
			precision: undefined,
			title: 'Location: Point',
			titleMultilingualLang: 'zh',
			titleMultilingualValue: '寺',
			url: undefined,
		});
	});

	test('each field comes back with its own bit, and the page link never does', () => {
		const own = MapPopupOwnField.Description | MapPopupOwnField.Image | MapPopupOwnField.Precision;

		expect(getTargetPopupItem({ ...item, own })).toEqual({ ...item, own, url: undefined });
		expect(getTargetPopupItem({ ...item, own: MapPopupOwnField.Precision })).toMatchObject({
			description: undefined,
			popupImageSources: undefined,
			precision: 2,
		});
	});

	test('a titled Point shows its own titles in place of the Location: Point pair', () => {
		expect(
			getTargetPopupItem({
				...item,
				ownTitle: 'Point',
				ownTitleMultilingualLang: 'zh',
				ownTitleMultilingualValue: '殿',
			}),
		).toMatchObject({ title: 'Point', titleMultilingualLang: 'zh', titleMultilingualValue: '殿' });
		expect(getTargetPopupItem({ ...item, ownTitle: 'Point' })).toMatchObject({
			title: 'Point',
			titleMultilingualLang: undefined,
			titleMultilingualValue: undefined,
		});
	});

	test('a Point titled only in another script leads with that title and repeats nothing above it', () => {
		expect(
			getTargetPopupItem({
				...item,
				ownTitleMultilingualLang: 'zh',
				ownTitleMultilingualValue: '殿',
			}),
		).toMatchObject({
			title: '殿',
			titleMultilingualLang: undefined,
			titleMultilingualValue: undefined,
		});
	});
});

describe('popup image', () => {
	const popupImageSources = [
		{ path: 'a/b-700x467.webp', width: 700 },
		{ path: 'a/b-350x233.webp', width: 350 },
	];

	test('the fallback src is the narrowest source under the image base', () => {
		expect(getPopupImageSrc(popupImageSources, 'https://img.example.com')).toBe(
			'https://img.example.com/a/b-350x233.webp',
		);
	});
});
