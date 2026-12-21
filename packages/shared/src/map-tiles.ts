export type Bounds = [west: number, south: number, east: number, north: number];

export interface TilePosition {
	column: number;
	row: number;
	zoom: number;
}

export const tileSize = 256;

export const tileZoomOffset = 1;

export function getTilePoint(
	{ latitude, longitude }: { latitude: number; longitude: number },
	zoom: number,
) {
	const tilesPerSide = 2 ** zoom;
	const mercatorY = Math.asinh(Math.tan((latitude * Math.PI) / 180));

	return {
		x: ((longitude + 180) / 360) * tilesPerSide,
		y: ((1 - mercatorY / Math.PI) / 2) * tilesPerSide,
	};
}

export function getTileBounds({ column, row, zoom }: TilePosition): Bounds {
	const tilesPerSide = 2 ** zoom;

	function toLongitude(edge: number) {
		return (edge / tilesPerSide) * 360 - 180;
	}

	function toLatitude(edge: number) {
		return (Math.atan(Math.sinh(Math.PI * (1 - (2 * edge) / tilesPerSide))) * 180) / Math.PI;
	}

	return [toLongitude(column), toLatitude(row + 1), toLongitude(column + 1), toLatitude(row)];
}

export function getTilesWithin([west, south, east, north]: Bounds, zoom: number) {
	const northWest = getTilePoint({ latitude: north, longitude: west }, zoom);
	const southEast = getTilePoint({ latitude: south, longitude: east }, zoom);
	const tiles: Array<TilePosition> = [];

	for (let row = Math.floor(northWest.y); row <= Math.floor(southEast.y); row++) {
		for (let column = Math.floor(northWest.x); column <= Math.floor(southEast.x); column++) {
			tiles.push({ column, row, zoom });
		}
	}

	return tiles;
}

export function isMissingTile(status: number, bytes: Uint8Array) {
	if (status === 404) return true;

	const start = new TextDecoder().decode(bytes.subarray(0, 200));

	return start.startsWith('<!DOCTYPE HTML') && start.includes('404 Not Found');
}
