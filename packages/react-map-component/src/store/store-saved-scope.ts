import { isMapView } from '@spectralcodex/map-codec';

import type { MapScopeState } from '#store/store-scope.ts';

import { mapScopeStorageKeyPrefix } from '#lib/constants.ts';
import { readSavedState, writeSavedState } from '#lib/saved-state.ts';

interface SavedScopeKey {
	mapId: string | undefined;
	scopeVersion: string | undefined;
}

interface SavedScope extends MapScopeState {
	scopeVersion: string;
}

function getScopeStorageKey(mapId: string) {
	return `${mapScopeStorageKeyPrefix}${mapId}`;
}

function isPendingTargetIds(value: unknown): value is MapScopeState['pendingTargetIds'] {
	return Array.isArray(value) && value.every((targetIds: unknown) => isMapView({ targetIds }));
}

export function writeSavedScope(
	{ mapId, scopeVersion }: SavedScopeKey,
	{ isScopeEnabled, pendingTargetIds, scope }: MapScopeState,
) {
	if (!mapId || !scopeVersion) return;

	writeSavedState(getScopeStorageKey(mapId), {
		isScopeEnabled,
		pendingTargetIds,
		scope,
		scopeVersion,
	} satisfies SavedScope);
}

function parseSavedScope({
	isScopeEnabled,
	pendingTargetIds,
	scope,
}: Partial<Record<keyof SavedScope, unknown>>): MapScopeState | undefined {
	if (typeof isScopeEnabled !== 'boolean' || !isPendingTargetIds(pendingTargetIds)) return;

	const view = { scope };

	if (!isMapView(view)) return;

	return { isScopeEnabled, pendingTargetIds, scope: view.scope };
}

export function readSavedScope({ mapId, scopeVersion }: SavedScopeKey): MapScopeState | undefined {
	if (!mapId || !scopeVersion) return;

	const saved = readSavedState<SavedScope>(getScopeStorageKey(mapId));

	// A rule holds build-time numbers, so under another numbering it could select a different Theme or Region
	return saved?.scopeVersion === scopeVersion ? parseSavedScope(saved) : undefined;
}
