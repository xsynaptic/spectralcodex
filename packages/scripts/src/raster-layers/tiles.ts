import type { TilePosition } from '@spectralcodex/shared/map-tiles';

import { getTilePoint, getTilesWithin, tileSize } from '@spectralcodex/shared/map-tiles';
import { openImageSource } from '@xsynaptic/astro-image-pipeline/node';

import { coverageBounds } from '#raster-layers/sheet-grid.ts';

export interface TileAlpha extends TilePosition {
	alpha: Uint8Array;
}

export interface YearImagery {
	tiles: Array<TileAlpha>;
	year: number;
}

const tileZoom = 8;

export function getTiles() {
	return getTilesWithin(coverageBounds, tileZoom);
}

export async function readTilePixels(bytes: Uint8Array) {
	const { data, info } = await openImageSource(bytes)
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });

	if (info.width !== tileSize || info.height !== tileSize || info.channels !== 4) {
		throw new Error(`Expected a ${String(tileSize)} pixel tile, got ${String(info.width)}`);
	}

	return new Uint8Array(data);
}

export async function readTileAlpha(bytes: Uint8Array) {
	const alpha = new Uint8Array(tileSize ** 2);

	if (bytes.length === 0) return alpha;

	const pixels = await readTilePixels(bytes);

	return alpha.map((_value, index) => pixels[index * 4 + 3] ?? 0);
}

export function isImageryAt(
	tiles: Array<TileAlpha>,
	position: { latitude: number; longitude: number },
) {
	const point = getTilePoint(position, tileZoom);
	const x = Math.floor(point.x * tileSize);
	const y = Math.floor(point.y * tileSize);
	const tile = tiles.find(
		({ column, row }) => column === Math.floor(x / tileSize) && row === Math.floor(y / tileSize),
	);

	if (!tile) return false;

	return (tile.alpha[(y % tileSize) * tileSize + (x % tileSize)] ?? 0) > 0;
}
