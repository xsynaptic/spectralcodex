import { tileSize } from '@spectralcodex/shared/map-tiles';
import { openImageSource } from '@xsynaptic/astro-image-pipeline/node';

export interface TileRegion {
	height: number;
	left: number;
	top: number;
	width: number;
}

export const blankTile = new Uint8Array();

export async function isBlank(bytes: Uint8Array) {
	if (bytes.length === 0) return true;

	const { channels, isOpaque } = await openImageSource(bytes).stats();

	return !isOpaque && channels.at(-1)?.max === 0;
}

export function stackTiles(nearest: Uint8Array, others: Array<Uint8Array>) {
	const layers = others.map((bytes) => ({
		blend: 'dest-over' as const,
		input: Buffer.from(bytes),
	}));

	return openImageSource(nearest).ensureAlpha().composite(layers).png().toBuffer();
}

export function enlargeRegion(bytes: Uint8Array, region: TileRegion) {
	return openImageSource(bytes).extract(region).resize(tileSize, tileSize).png().toBuffer();
}
