import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { addMissedView, clearMissedViews, readMissedViewKeys } from '#lib/missed-views.ts';
import { stubStorage } from '#lib/storage-test-utils.ts';

const key = { mapId: 'atlas', scopeVersion: 'numbering' };

beforeEach(() => {
	stubStorage();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

test('keeps the missed views in order, and a sync on the same page adds nothing', () => {
	for (const viewKey of ['region', 'temple', 'temple', 'region', 'region', 'temple']) {
		addMissedView(key, viewKey);
	}

	expect(readMissedViewKeys(key)).toEqual(['region', 'temple', 'region', 'temple']);

	clearMissedViews(key);
	expect(readMissedViewKeys(key)).toEqual([]);
});

test('drops the views listed under another numbering of Themes and Regions', () => {
	const renumbered = { ...key, scopeVersion: 'renumbered' };

	addMissedView(key, 'region');
	expect(readMissedViewKeys(renumbered)).toEqual([]);

	addMissedView(renumbered, 'temple');
	expect(readMissedViewKeys(renumbered)).toEqual(['temple']);
});
