import { openImageSource } from '@xsynaptic/astro-image-pipeline/node';

import { coverageBounds } from '#orthophoto-coverage/sheet-grid.ts';

export interface Tile {
	column: number;
	row: number;
}

export interface TileAlpha extends Tile {
	alpha: Uint8Array;
}

// A sheet is about five pixels wide at this zoom, so twelve tiles show every sheet in a year
export const tileZoom = 8;

const tileSize = 256;
const tilesPerSide = 2 ** tileZoom;

function toPixel({ latitude, longitude }: { latitude: number; longitude: number }) {
	const worldSize = tilesPerSide * tileSize;
	const mercatorY = Math.asinh(Math.tan((latitude * Math.PI) / 180));

	return {
		x: Math.floor(((longitude + 180) / 360) * worldSize),
		y: Math.floor(((1 - mercatorY / Math.PI) / 2) * worldSize),
	};
}

export function getTiles() {
	const [west, south, east, north] = coverageBounds;
	const northWest = toPixel({ latitude: north, longitude: west });
	const southEast = toPixel({ latitude: south, longitude: east });
	const tiles: Array<Tile> = [];

	for (
		let row = Math.floor(northWest.y / tileSize);
		row <= Math.floor(southEast.y / tileSize);
		row++
	) {
		for (
			let column = Math.floor(northWest.x / tileSize);
			column <= Math.floor(southEast.x / tileSize);
			column++
		) {
			tiles.push({ column, row });
		}
	}

	return tiles;
}

export async function readTileAlpha(bytes: Uint8Array) {
	// Some layers answer a blank tile with a success status and no bytes, where others send a transparent image
	if (bytes.length === 0) return new Uint8Array(tileSize * tileSize);

	const { data, info } = await openImageSource(bytes)
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });

	if (info.width !== tileSize || info.height !== tileSize) {
		throw new Error(`Expected a ${String(tileSize)} pixel tile, got ${String(info.width)}`);
	}

	const alpha = new Uint8Array(tileSize * tileSize);

	for (let index = 0; index < alpha.length; index++) {
		alpha[index] = data[index * info.channels + info.channels - 1] ?? 0;
	}

	return alpha;
}

export function isImageryAt(
	tiles: Array<TileAlpha>,
	position: { latitude: number; longitude: number },
) {
	const { x, y } = toPixel(position);
	const tile = tiles.find(
		({ column, row }) => column === Math.floor(x / tileSize) && row === Math.floor(y / tileSize),
	);

	if (!tile) return false;

	return (tile.alpha[(y % tileSize) * tileSize + (x % tileSize)] ?? 0) > 0;
}
