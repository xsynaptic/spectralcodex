import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import type { MapScopeState } from '#store/store-scope.ts';

import { stubStorage } from '#lib/storage-test-utils.ts';
import { readSavedScope, writeSavedScope } from '#store/store-saved-scope.ts';

const key = { mapId: 'atlas', scopeVersion: 'numbering' };

const held: MapScopeState = {
	isScopeEnabled: false,
	pendingTargetIds: [['theater', 'theater-1'], ['temple']],
	scope: { rule: { index: 3, type: 'theme' }, title: 'Theaters', url: '/themes/theaters/' },
};

beforeEach(() => {
	stubStorage();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('readSavedScope', () => {
	test('returns the Scope, its switch and the Locations still waiting for rows', () => {
		writeSavedScope(key, held);

		expect(readSavedScope(key)).toEqual(held);
	});

	test('drops a Scope saved under another numbering of Themes and Regions', () => {
		writeSavedScope(key, held);

		expect(readSavedScope({ ...key, scopeVersion: 'renumbered' })).toBeUndefined();
	});

	test('a later save with no Scope replaces the one before it', () => {
		writeSavedScope(key, held);
		writeSavedScope(key, { isScopeEnabled: true, pendingTargetIds: [], scope: undefined });

		expect(readSavedScope(key)).toBeUndefined();
	});
});
