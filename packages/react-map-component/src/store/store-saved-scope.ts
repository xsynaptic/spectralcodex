import { isMapView } from '@spectralcodex/map-codec';

import type { MapScopeState } from '#store/store-scope.ts';

import { mapScopeStorageKeyPrefix } from '#lib/constants.ts';
import { createSavedState } from '#lib/saved-state.ts';

interface SavedScopeKey {
	mapId: string | undefined;
	scopeVersion: string | undefined;
}

interface SavedScope extends MapScopeState {
	scopeVersion: string;
}

function isPendingTargetIds(value: unknown): value is MapScopeState['pendingTargetIds'] {
	return Array.isArray(value) && value.every((targetIds: unknown) => isMapView({ targetIds }));
}

const savedScope = createSavedState<SavedScope>({
	parse: ({ isScopeEnabled, pendingTargetIds, scope, scopeVersion }) => {
		if (typeof isScopeEnabled !== 'boolean' || !isPendingTargetIds(pendingTargetIds)) return;
		if (typeof scopeVersion !== 'string') return;

		const view = { scope };

		if (!isMapView(view)) return;

		return { isScopeEnabled, pendingTargetIds, scope: view.scope, scopeVersion };
	},
	prefix: mapScopeStorageKeyPrefix,
});

export function writeSavedScope(
	{ mapId, scopeVersion }: SavedScopeKey,
	{ isScopeEnabled, pendingTargetIds, scope }: MapScopeState,
) {
	if (!scopeVersion) return;

	savedScope.write(mapId, { isScopeEnabled, pendingTargetIds, scope, scopeVersion });
}

export function readSavedScope({ mapId, scopeVersion }: SavedScopeKey): MapScopeState | undefined {
	const saved = savedScope.read(mapId);

	// A rule holds build-time numbers, so under another numbering it could select a different Theme or Region
	if (!saved || saved.scopeVersion !== scopeVersion) return;

	const { isScopeEnabled, pendingTargetIds, scope } = saved;

	return { isScopeEnabled, pendingTargetIds, scope };
}
