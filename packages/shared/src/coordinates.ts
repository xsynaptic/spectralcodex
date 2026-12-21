export interface Coordinates {
	lat: number;
	lng: number;
}

export const coordinatesPrecision = 6;

export function roundCoordinate(value: number) {
	return Number(value.toFixed(coordinatesPrecision));
}

export function formatCoordinates({ lat, lng }: Coordinates) {
	return `${String(roundCoordinate(lat))}, ${String(roundCoordinate(lng))}`;
}
