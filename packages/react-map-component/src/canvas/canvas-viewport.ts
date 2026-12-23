import type { MapComponentProps, MapInitialViewState } from '#lib/types.ts';

import { mapViewportStorageKeyPrefix } from '#lib/constants.ts';
import { createSavedState } from '#lib/saved-state.ts';

const fitBoundsOptions = { padding: { bottom: 20, left: 50, right: 50, top: 20 } };

type InitialViewStateOptions = Pick<MapComponentProps, 'bounds' | 'mapId' | 'maxBounds'>;

interface SavedViewport {
	latitude: number;
	longitude: number;
	zoom: number;
}

export const savedViewport = createSavedState<SavedViewport>({
	parse: ({ latitude, longitude, zoom }) => {
		if (typeof latitude !== 'number' || typeof longitude !== 'number' || typeof zoom !== 'number') {
			return;
		}

		return { latitude, longitude, zoom };
	},
	prefix: mapViewportStorageKeyPrefix,
});

export function getInitialViewState({
	bounds,
	mapId,
	maxBounds,
}: InitialViewStateOptions): NonNullable<MapInitialViewState> {
	const maxBoundsOption = maxBounds ? { maxBounds } : {};
	const saved = savedViewport.read(mapId);

	if (saved) return { ...maxBoundsOption, ...saved };

	return { ...maxBoundsOption, bounds, fitBoundsOptions };
}
