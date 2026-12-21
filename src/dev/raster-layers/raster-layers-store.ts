import type { RasterLayerDefinition } from '@spectralcodex/shared/schemas';

import { openImageSource } from '@xsynaptic/astro-image-pipeline/node';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import pLimit from 'p-limit';

export interface TileRequest {
	keep: RasterLayerDefinition['keepTiles'];
	path: string;
	url: string;
}

interface PendingTile {
	canceller: AbortController;
	waiting: number;
}

interface TileInFlight {
	answer: Promise<Uint8Array | undefined>;
	pending: PendingTile;
}

interface TileStoreOptions {
	onFailure: (message: string) => void;
	tilesPath: string;
}

// As many as a browser opens to one server
const maxConcurrentRequests = 6;
const maxAttempts = 2;
const timeoutMs = 30_000;
const pauseMs = 30_000;

// Most tiles arrive within this, so only a stalled one is lost when the map moves away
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

async function saveTile(filePath: string, bytes: Uint8Array) {
	const temporary = `${filePath}.${randomUUID()}.tmp`;

	await fs.mkdir(path.dirname(filePath), { recursive: true });
	await fs.writeFile(temporary, bytes);
	await fs.rename(temporary, filePath);
}

async function isBlank(bytes: Uint8Array) {
	if (bytes.length === 0) return true;

	// Decoding also rejects an error page that was sent with a success status
	const { channels, isOpaque } = await openImageSource(bytes).stats();

	return !isOpaque && channels.at(-1)?.max === 0;
}

// A tile is transparent where its year has no imagery, so stacking fills each area with its nearest year
export function stackTiles(nearest: Uint8Array, others: Array<Uint8Array>) {
	const layers = others.map((bytes) => ({
		blend: 'dest-over' as const,
		input: Buffer.from(bytes),
	}));

	return openImageSource(nearest).ensureAlpha().composite(layers).png().toBuffer();
}

async function fetchTile(url: string, canceller: AbortController) {
	const response = await fetch(url, {
		signal: AbortSignal.any([canceller.signal, AbortSignal.timeout(timeoutMs)]),
	});

	if (!response.ok) throw new Error(`responded ${String(response.status)}`);

	const bytes = new Uint8Array(await response.arrayBuffer());

	return (await isBlank(bytes)) ? blankTile : bytes;
}

export function createTileStore({ onFailure, tilesPath }: TileStoreOptions) {
	const limit = pLimit(maxConcurrentRequests);
	const inFlight = new Map<string, TileInFlight>();
	let pausedUntil = 0;

	async function requestTile(url: string, pending: PendingTile) {
		for (let attempt = 1; attempt <= maxAttempts; attempt++) {
			if (pending.waiting === 0 || Date.now() < pausedUntil) return;

			try {
				return await fetchTile(url, pending.canceller);
			} catch (error) {
				if (pending.waiting === 0) return;
				if (attempt < maxAttempts) continue;

				pausedUntil = Date.now() + pauseMs;
				onFailure(`${url}: ${error instanceof Error ? error.message : String(error)}`);
			}
		}

		return;
	}

	async function loadTile(tile: TileRequest, pending: PendingTile) {
		const filePath = path.join(tilesPath, tile.path);
		const savedBytes = await readSavedTile(filePath);

		if (savedBytes) return savedBytes;

		const bytes = await limit(() => requestTile(tile.url, pending));

		if (!bytes) return;

		const isKept = tile.keep === 'all' || (tile.keep === 'imagery' && bytes.length > 0);

		if (isKept) await saveTile(filePath, bytes);

		return bytes;
	}

	function forget(tilePath: string, pending: PendingTile) {
		if (inFlight.get(tilePath)?.pending === pending) inFlight.delete(tilePath);
	}

	async function loadOnce(tile: TileRequest, pending: PendingTile) {
		try {
			return await loadTile(tile, pending);
		} finally {
			forget(tile.path, pending);
		}
	}

	function startTile(tile: TileRequest): TileInFlight {
		const pending = { canceller: new AbortController(), waiting: 0 };
		const started = { answer: loadOnce(tile, pending), pending };

		inFlight.set(tile.path, started);

		return started;
	}

	// Answers no bytes for a blank tile, and `undefined` when the source is not responding
	return function getTile(tile: TileRequest, signal: AbortSignal) {
		const { answer, pending } = inFlight.get(tile.path) ?? startTile(tile);

		pending.waiting += 1;

		signal.addEventListener('abort', () => {
			pending.waiting -= 1;

			setTimeout(() => {
				if (pending.waiting > 0) return;

				forget(tile.path, pending);
				pending.canceller.abort();
			}, cancelDelayMs);
		});

		return answer;
	};
}
