import { rasterRetryDelayMs } from '@spectralcodex/shared/constants';
import { writeFileAtomic } from '@spectralcodex/shared/files';
import { openImageSource } from '@xsynaptic/astro-image-pipeline/node';
import fs from 'node:fs/promises';
import path from 'node:path';
import pLimit from 'p-limit';

export interface TileRequest {
	isBlankKept: boolean;
	path: string;
	url: string;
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

const blankTile = new Uint8Array();

async function readSavedTile(filePath: string) {
	try {
		return new Uint8Array(await fs.readFile(filePath));
	} catch (error) {
		if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return;

		throw error;
	}
}

async function isBlank(bytes: Uint8Array) {
	if (bytes.length === 0) return true;

	// Decoding also rejects an error page that was sent with a success status
	const { channels, isOpaque } = await openImageSource(bytes).stats();

	return !isOpaque && channels.at(-1)?.max === 0;
}

function stackTiles(nearest: Uint8Array, others: Array<Uint8Array>) {
	const layers = others.map((bytes) => ({
		blend: 'dest-over' as const,
		input: Buffer.from(bytes),
	}));

	return openImageSource(nearest).ensureAlpha().composite(layers).png().toBuffer();
}

async function fetchTile(url: string, signal: AbortSignal) {
	const response = await fetch(url, {
		signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
	});

	if (!response.ok) throw new Error(`responded ${String(response.status)}`);

	const bytes = new Uint8Array(await response.arrayBuffer());

	return (await isBlank(bytes)) ? blankTile : bytes;
}

export function createTileStore({ onFailure, tilesPath }: TileStoreOptions) {
	const limit = pLimit(maxConcurrentRequests);
	const inFlight = new Map<string, (signal: AbortSignal) => ReturnType<typeof loadTile>>();
	let pausedUntil = 0;

	async function requestTile(url: string, { isWanted, signal }: TileDemand) {
		for (let attempt = 1; attempt <= maxAttempts; attempt++) {
			if (!isWanted() || Date.now() < pausedUntil) return;

			try {
				return await fetchTile(url, signal);
			} catch (error) {
				if (!isWanted()) return;
				if (attempt < maxAttempts) continue;

				pausedUntil = Date.now() + rasterRetryDelayMs;
				onFailure(`${url}: ${error instanceof Error ? error.message : String(error)}`);
			}
		}

		return;
	}

	async function loadTile(tile: TileRequest, demand: TileDemand) {
		const filePath = path.join(tilesPath, tile.path);
		const savedBytes = await readSavedTile(filePath);

		if (savedBytes) return savedBytes;

		const bytes = await limit(() => requestTile(tile.url, demand));

		if (bytes && (tile.isBlankKept || bytes.length > 0)) await writeFileAtomic(filePath, bytes);

		return bytes;
	}

	function startTile(tile: TileRequest) {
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

	return async function getTile(tiles: Array<TileRequest>, signal: AbortSignal) {
		const answers = await Promise.all(
			tiles.map((tile) => (inFlight.get(tile.path) ?? startTile(tile))(signal)),
		);
		const images: Array<Uint8Array> = [];

		for (const bytes of answers) {
			if (!bytes) return;
			if (bytes.length > 0) images.push(bytes);
		}

		const [nearest, ...others] = images;

		if (!nearest) return blankTile;

		return others.length > 0 ? stackTiles(nearest, others) : nearest;
	};
}
