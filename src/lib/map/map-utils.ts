import type { Position } from 'geojson';

import { coordinatesPrecision } from '@spectralcodex/shared/constants';

export const getTruncatedLngLat = (coordinates: Position): [number, number] => [
	Number(coordinates[0]?.toFixed(coordinatesPrecision.published) ?? 0),
	Number(coordinates[1]?.toFixed(coordinatesPrecision.published) ?? 0),
];
