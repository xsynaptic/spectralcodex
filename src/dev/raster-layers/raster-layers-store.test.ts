import { openImageSource } from '@xsynaptic/astro-image-pipeline/node';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { createTileStore } from '#dev/raster-layers/raster-layers-store.ts';

const fetchMock = vi.fn<(url: string, options: RequestInit) => Promise<Response>>();
const onFailure = vi.fn<(message: string) => void>();
const { signal } = new AbortController();

let tilesPath: string;

async function drawTile(alpha: number) {
	const pixels = new Uint8Array(256 * 256 * 4).fill(alpha);
	const image = openImageSource(pixels, { raw: { channels: 4, height: 256, width: 256 } });

	return new Uint8Array(await image.png().toBuffer());
}

function getRequest(name: string, isBlankKept = true) {
	return [{ isBlankKept, path: `survey/${name}`, url: `https://tiles.test/${name}` }];
}

function stall(_url: string, options: RequestInit) {
	return new Promise<Response>((_resolve, reject) => {
		options.signal?.addEventListener('abort', () => {
			reject(new Error('Aborted'));
		});
	});
}

beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['Date', 'setTimeout'] });
	vi.stubGlobal('fetch', fetchMock);
	tilesPath = await mkdtemp(path.join(tmpdir(), 'raster-layers-'));
});

afterEach(async () => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
	fetchMock.mockReset();
	onFailure.mockReset();
	await rm(tilesPath, { force: true, recursive: true });
});

test('asks once for a tile, then reads it from disk', async () => {
	const image = await drawTile(128);

	fetchMock.mockImplementation(() => Promise.resolve(new Response(image)));

	const getTile = createTileStore({ onFailure, tilesPath });

	await Promise.all([getTile(getRequest('1'), signal), getTile(getRequest('1'), signal)]);

	expect(await createTileStore({ onFailure, tilesPath })(getRequest('1'), signal)).toEqual(image);
	expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('saves blank tiles only for a layer that keeps them', async () => {
	const tiles = { blank: await drawTile(0), image: await drawTile(128) };

	fetchMock.mockImplementation((url) =>
		Promise.resolve(new Response(url.includes('blank') ? tiles.blank : tiles.image)),
	);

	const getTile = createTileStore({ onFailure, tilesPath });

	expect(await getTile(getRequest('blank-kept', true), signal)).toHaveLength(0);
	expect(await getTile(getRequest('blank-dropped', false), signal)).toHaveLength(0);
	expect(await getTile(getRequest('image', false), signal)).toEqual(tiles.image);

	const savedNames = await readdir(path.join(tilesPath, 'survey'));

	expect(new Set(savedNames)).toEqual(new Set(['blank-kept', 'image']));
});

test('tries a tile twice, then leaves the source alone for 30 seconds', async () => {
	const getTile = createTileStore({ onFailure, tilesPath });

	fetchMock.mockImplementation(() => Promise.resolve(new Response('<html>Busy</html>')));

	expect(await getTile(getRequest('1'), signal)).toBeUndefined();
	expect(await getTile(getRequest('2'), signal)).toBeUndefined();
	expect(fetchMock).toHaveBeenCalledTimes(2);
	expect(onFailure).toHaveBeenCalledTimes(1);
	expect(await readdir(tilesPath)).toEqual([]);

	const image = await drawTile(128);

	fetchMock.mockImplementation(() => Promise.resolve(new Response(image)));
	vi.advanceTimersByTime(30_000);

	expect(await getTile(getRequest('2'), signal)).toEqual(image);
});

test('cancels stalled requests the map has left, without pausing', async () => {
	const image = await drawTile(128);
	const getTile = createTileStore({ onFailure, tilesPath });
	const leaving = new AbortController();

	fetchMock.mockImplementation(stall);

	const left = ['1', '2', '3', '4', '5', '6', '7'].map((name) =>
		getTile(getRequest(name), leaving.signal),
	);
	const wanted = getTile(getRequest('8'), signal);

	await vi.waitFor(() => {
		expect(fetchMock).toHaveBeenCalledTimes(6);
	});

	fetchMock.mockImplementation(() => Promise.resolve(new Response(image)));
	leaving.abort();
	await vi.advanceTimersByTimeAsync(1000);

	expect(await wanted).toEqual(image);
	expect(await Promise.all(left)).toEqual(Array.from({ length: 7 }));
	expect(fetchMock).toHaveBeenCalledTimes(7);
	expect(onFailure).not.toHaveBeenCalled();
});

test('does not pause when a tile fails just after the map leaves it', async () => {
	const image = await drawTile(128);
	const getTile = createTileStore({ onFailure, tilesPath });
	const leaving = new AbortController();

	fetchMock.mockImplementation(() => {
		leaving.abort();

		return Promise.resolve(new Response('Busy', { status: 500 }));
	});

	expect(await getTile(getRequest('1'), leaving.signal)).toBeUndefined();

	fetchMock.mockImplementation(() => Promise.resolve(new Response(image)));

	expect(await getTile(getRequest('2'), signal)).toEqual(image);
	expect(onFailure).not.toHaveBeenCalled();
});

test('stacks the nearest year on top, and fills its gaps from the next', async () => {
	function drawRow(colours: Array<Array<number>>) {
		return openImageSource(new Uint8Array(colours.flat()), {
			raw: { channels: 4, height: 1, width: 3 },
		})
			.png()
			.toBuffer();
	}

	const [clear, red, green, blue] = [
		[0, 0, 0, 0],
		[255, 0, 0, 255],
		[0, 255, 0, 255],
		[0, 0, 255, 255],
	] as const;
	const tiles: Record<string, Buffer> = {
		'https://tiles.test/first': await drawRow([[...red], [...clear], [...clear]]),
		'https://tiles.test/second': await drawRow([[...green], [...green], [...clear]]),
		'https://tiles.test/third': await drawRow([[...blue], [...blue], [...blue]]),
	};

	fetchMock.mockImplementation((url) =>
		Promise.resolve(new Response(new Uint8Array(tiles[url] ?? []))),
	);

	const stacked = await createTileStore({ onFailure, tilesPath })(
		['first', 'second', 'third'].flatMap((name) => getRequest(name)),
		signal,
	);

	expect([
		...(await openImageSource(stacked ?? new Uint8Array())
			.raw()
			.toBuffer()),
	]).toEqual([...red, ...green, ...blue]);
});
