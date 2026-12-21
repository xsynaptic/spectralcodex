import type { RasterEdition } from '@spectralcodex/shared/schemas';

import { rasterRetryDelayMs } from '@spectralcodex/shared/constants';
import { writeFileAtomic } from '@spectralcodex/shared/files';
import { isMissingTile } from '@spectralcodex/shared/map-tiles';
import fs from 'node:fs/promises';
import path from 'node:path';
import pLimit from 'p-limit';

import type { TilePixel, TileRegion } from '#dev/raster-layers/raster-layers-images.ts';

import {
	blankTile,
	enlargeRegion,
	isBlank,
	isVisibleAt,
	stackTiles,
} from '#dev/raster-layers/raster-layers-images.ts';

interface TileAddress {
	path: string;
	region?: TileRegion;
	url: string;
}

export interface TileRequest extends TileAddress {
	edition: RasterEdition;
	widerTiles: Array<TileAddress>;
}

interface TileStoreOptions {
	onFailure: (message: string) => void;
	tilesPath: string;
}

interface TileDemand {
	isWanted: () => boolean;
	signal: AbortSignal;
}

const maxConcurrentRequests = 6;
const maxAttempts = 2;
const timeoutMs = 30_000;
const cancelDelayMs = 1000;

async function readSavedTile(filePath: string) {
	try {
		return new Uint8Array(await fs.readFile(filePath));
	} catch (error) {
		if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return;

		throw error;
	}
}

async function fetchTile(url: string, signal: AbortSignal) {
	const response = await fetch(url, {
		signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
	});

	const bytes = new Uint8Array(await response.arrayBuffer());

	if (isMissingTile(response.status, bytes)) return blankTile;
	if (!response.ok) throw new Error(`responded ${String(response.status)}`);

	return (await isBlank(bytes)) ? blankTile : bytes;
}

export function createTileStore({ onFailure, tilesPath }: TileStoreOptions) {
	const limit = pLimit(maxConcurrentRequests);
	const inFlight = new Map<string, (signal: AbortSignal) => ReturnType<typeof loadTile>>();
	const pausedUntil = new Map<string, number>();

	function isPaused(origin: string) {
		return Date.now() < (pausedUntil.get(origin) ?? 0);
	}

	async function requestTile(url: string, { isWanted, signal }: TileDemand) {
		const { origin } = new URL(url);

		for (let attempt = 1; attempt <= maxAttempts; attempt++) {
			if (!isWanted() || isPaused(origin)) return;

			try {
				return await fetchTile(url, signal);
			} catch (error) {
				if (!isWanted()) return;
				if (attempt < maxAttempts) continue;

				pausedUntil.set(origin, Date.now() + rasterRetryDelayMs);
				onFailure(`${url}: ${error instanceof Error ? error.message : String(error)}`);
			}
		}

		return;
	}

	async function loadTile(tile: TileAddress, demand: TileDemand) {
		const filePath = path.join(tilesPath, tile.path);
		const savedBytes = await readSavedTile(filePath);

		if (savedBytes) return savedBytes;

		const bytes = await limit(() => requestTile(tile.url, demand));

		if (bytes) await writeFileAtomic(filePath, bytes);

		return bytes;
	}

	function startTile(tile: TileAddress) {
		const canceller = new AbortController();
		let waiting = 0;

		const answer = load();

		async function load() {
			try {
				return await loadTile(tile, {
					isWanted: () => waiting > 0,
					signal: canceller.signal,
				});
			} finally {
				forget();
			}
		}

		function forget() {
			if (inFlight.get(tile.path) === join) inFlight.delete(tile.path);
		}

		function join(signal: AbortSignal) {
			waiting += 1;

			signal.addEventListener('abort', () => {
				waiting -= 1;

				setTimeout(() => {
					if (waiting > 0) return;

					forget();
					canceller.abort();
				}, cancelDelayMs);
			});

			return answer;
		}

		inFlight.set(tile.path, join);

		return join;
	}

	function joinTile(tile: TileAddress, signal: AbortSignal) {
		return (inFlight.get(tile.path) ?? startTile(tile))(signal);
	}

	async function getFilledTile({ widerTiles, ...tile }: TileRequest, signal: AbortSignal) {
		for (const { region, ...address } of [tile, ...widerTiles]) {
			const bytes = await joinTile(address, signal);

			if (!bytes) return;
			if (bytes.length === 0) continue;

			return region ? enlargeRegion(bytes, region) : bytes;
		}

		return blankTile;
	}

	return {
		async findEditionsAt(tiles: Array<TileRequest>, pixel: TilePixel, signal: AbortSignal) {
			const editions: Array<RasterEdition> = [];

			for (const tile of tiles) {
				const { edition } = tile;

				if (editions[0] && editions[0].year !== edition.year) break;

				const bytes = await getFilledTile(tile, signal);

				if (!bytes) return;
				if (bytes.length > 0 && (await isVisibleAt(bytes, pixel))) editions.push(edition);
			}

			return editions;
		},
		async getTile(tiles: Array<TileRequest>, signal: AbortSignal) {
			const answers = await Promise.all(tiles.map((tile) => getFilledTile(tile, signal)));
			const images: Array<Uint8Array> = [];

			for (const bytes of answers) {
				if (!bytes) return;
				if (bytes.length > 0) images.push(bytes);
			}

			const [nearest, ...others] = images;

			if (!nearest) return blankTile;

			return others.length > 0 ? stackTiles(nearest, others) : nearest;
		},
	};
}
