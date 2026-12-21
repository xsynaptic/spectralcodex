import type { Position } from 'geojson';

import { roundCoordinate } from '@spectralcodex/shared/coordinates';

export const getRoundedLngLat = ([lng = 0, lat = 0]: Position): [number, number] => [
	roundCoordinate(lng),
	roundCoordinate(lat),
];
