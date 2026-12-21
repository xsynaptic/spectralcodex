import type { MapComponentProps, MapInitialViewState } from '#lib/types.ts';

import { mapViewportStorageKeyPrefix } from '#lib/constants.ts';
import { readSavedState, writeSavedState } from '#lib/saved-state.ts';

const defaultZoom = 12;
const fitBoundsOptions = { padding: { bottom: 20, left: 50, right: 50, top: 20 } };

interface InitialViewStateOptions {
	bounds?: MapComponentProps['bounds'] | undefined;
	center?: MapComponentProps['center'] | undefined;
	mapId?: MapComponentProps['mapId'] | undefined;
	maxBounds?: MapComponentProps['maxBounds'] | undefined;
	zoom?: MapComponentProps['zoom'] | undefined;
}

interface SavedViewport {
	latitude: number;
	longitude: number;
	zoom: number;
}

export function getInitialViewState({
	bounds,
	center,
	mapId,
	maxBounds,
	zoom,
}: InitialViewStateOptions): NonNullable<MapInitialViewState> {
	const maxBoundsOption = maxBounds ? { maxBounds } : {};
	const saved = readSavedViewport(mapId);

	if (saved) return { ...maxBoundsOption, ...saved };

	const viewState = { ...maxBoundsOption, fitBoundsOptions, zoom: zoom ?? defaultZoom };

	if (bounds) return { ...viewState, bounds };

	const [longitude, latitude] = center ?? [0, 0];

	return { ...viewState, latitude, longitude };
}

export function writeSavedViewport(mapId: string, viewport: SavedViewport) {
	writeSavedState(getViewportStorageKey(mapId), viewport);
}

function getViewportStorageKey(mapId: string) {
	return `${mapViewportStorageKeyPrefix}${mapId}`;
}

export function readSavedViewport(mapId: string | undefined): SavedViewport | undefined {
	if (!mapId) return;

	const { latitude, longitude, zoom } =
		readSavedState<SavedViewport>(getViewportStorageKey(mapId)) ?? {};

	if (typeof latitude !== 'number' || typeof longitude !== 'number' || typeof zoom !== 'number') {
		return;
	}

	return { latitude, longitude, zoom };
}
