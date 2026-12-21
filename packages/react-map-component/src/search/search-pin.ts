import type { LngLatBounds } from 'maplibre-gl';

import { formatCoordinates } from '@spectralcodex/shared/coordinates';

import type { MapSearchResult } from '#search/search-factory.ts';

import { parseCoordinates } from '#lib/coordinates.ts';

export function searchPin(
	query: string,
	maxBounds: LngLatBounds | null | undefined,
): Array<MapSearchResult> | undefined {
	const coordinates = parseCoordinates(query);

	if (!coordinates) return;
	if (maxBounds && !maxBounds.contains(coordinates)) return [];

	return [
		{
			center: [coordinates.lng, coordinates.lat],
			key: 'pin',
			kind: 'pin',
			title: { text: formatCoordinates(coordinates) },
		},
	];
}
