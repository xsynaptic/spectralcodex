import { mapDataLayerStorageKeyPrefix, mapRasterStorageKeyPrefix } from '#lib/constants.ts';
import { readSavedState, writeSavedState } from '#lib/saved-state.ts';

interface SavedRasterLayer {
	isOn: boolean;
	layerId: string | undefined;
	opacity: number;
	topId: string | undefined;
	year: number | undefined;
}

interface SavedDataLayer {
	layerId: string | undefined;
	opacity: number;
}

const defaultOpacity = 1;

function parseOpacity(value: unknown) {
	return typeof value === 'number' && value >= 0 && value <= 1 ? value : defaultOpacity;
}

function parseString(value: unknown) {
	return typeof value === 'string' ? value : undefined;
}

function parseYear(value: unknown) {
	return typeof value === 'number' && Number.isSafeInteger(value) ? value : undefined;
}

function getRasterStorageKey(mapId: string) {
	return `${mapRasterStorageKeyPrefix}${mapId}`;
}

function getDataLayerStorageKey(mapId: string) {
	return `${mapDataLayerStorageKeyPrefix}${mapId}`;
}

export function writeSavedRasterLayer(mapId: string | undefined, state: SavedRasterLayer) {
	if (!mapId) return;

	writeSavedState(getRasterStorageKey(mapId), state);
}

export function readSavedRasterLayer(mapId: string | undefined): SavedRasterLayer {
	const saved = mapId ? readSavedState<SavedRasterLayer>(getRasterStorageKey(mapId)) : undefined;

	return {
		isOn: saved?.isOn === true,
		layerId: parseString(saved?.layerId),
		opacity: parseOpacity(saved?.opacity),
		topId: parseString(saved?.topId),
		year: parseYear(saved?.year),
	};
}

export function writeSavedDataLayer(mapId: string | undefined, state: SavedDataLayer) {
	if (!mapId) return;

	writeSavedState(getDataLayerStorageKey(mapId), state);
}

export function readSavedDataLayer(mapId: string | undefined): SavedDataLayer {
	const saved = mapId ? readSavedState<SavedDataLayer>(getDataLayerStorageKey(mapId)) : undefined;

	return { layerId: parseString(saved?.layerId), opacity: parseOpacity(saved?.opacity) };
}
