import { openImageSource } from '@xsynaptic/astro-image-pipeline/node';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { createTileStore } from '#config/raster-layers/raster-layers-store.ts';

const fetchMock = vi.fn<(url: string, options: RequestInit) => Promise<Response>>();
const onFailure = vi.fn<(message: string) => void>();
const { signal } = new AbortController();

let tilesPath: string;

async function drawTile(alpha: number) {
	const pixels = new Uint8Array(256 * 256 * 4).fill(alpha);
	const image = openImageSource(pixels, { raw: { channels: 4, height: 256, width: 256 } });

	return new Uint8Array(await image.png().toBuffer());
}

function getRequest(name: string) {
	return [
		{
			edition: { id: name, note: name, tileSet: name, year: 1950, yearLabel: '1950' },
			path: `survey/${name}`,
			url: `https://tiles.test/${name}`,
			widerTiles: [],
		},
	];
}

async function drawColumns(colourAt: (column: number) => Array<number>) {
	const pixels = new Uint8Array(256 * 256 * 4);

	for (let index = 0; index < 256 * 256; index++) pixels.set(colourAt(index % 256), index * 4);

	const image = openImageSource(pixels, { raw: { channels: 4, height: 256, width: 256 } });

	return new Uint8Array(await image.png().toBuffer());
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

	const store = createTileStore({ onFailure, tilesPath });

	await Promise.all([
		store.getTile(getRequest('1'), signal),
		store.getTile(getRequest('1'), signal),
	]);

	expect(await createTileStore({ onFailure, tilesPath }).getTile(getRequest('1'), signal)).toEqual(
		image,
	);
	expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('saves a blank tile, so that it is asked for once', async () => {
	const image = await drawTile(0);

	fetchMock.mockImplementation(() => Promise.resolve(new Response(image)));

	const store = createTileStore({ onFailure, tilesPath });

	expect(await store.getTile(getRequest('blank'), signal)).toHaveLength(0);
	expect(await store.getTile(getRequest('blank'), signal)).toHaveLength(0);
	expect(fetchMock).toHaveBeenCalledTimes(1);
});

test('never asks the network for a tile of an edition kept only on this computer', async () => {
	const request = getRequest('scan').map((tile) => ({ ...tile, url: undefined }));

	expect(await createTileStore({ onFailure, tilesPath }).getTile(request, signal)).toHaveLength(0);
	expect(fetchMock).not.toHaveBeenCalled();
	expect(onFailure).not.toHaveBeenCalled();
});

test('tries a tile twice, then leaves the source alone for 30 seconds', async () => {
	const store = createTileStore({ onFailure, tilesPath });

	fetchMock.mockImplementation(() => Promise.resolve(new Response('<html>Busy</html>')));

	expect(await store.getTile(getRequest('1'), signal)).toBeUndefined();
	expect(await store.getTile(getRequest('2'), signal)).toBeUndefined();
	expect(fetchMock).toHaveBeenCalledTimes(2);
	expect(onFailure).toHaveBeenCalledTimes(1);
	expect(await readdir(tilesPath)).toEqual([]);

	const image = await drawTile(128);

	fetchMock.mockImplementation(() => Promise.resolve(new Response(image)));
	vi.advanceTimersByTime(30_000);

	expect(await store.getTile(getRequest('2'), signal)).toEqual(image);
});

test('cancels stalled requests the map has left, without pausing', async () => {
	const image = await drawTile(128);
	const store = createTileStore({ onFailure, tilesPath });
	const leaving = new AbortController();

	fetchMock.mockImplementation(stall);

	const left = ['1', '2', '3', '4', '5', '6', '7'].map((name) =>
		store.getTile(getRequest(name), leaving.signal),
	);
	const wanted = store.getTile(getRequest('8'), signal);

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
	const store = createTileStore({ onFailure, tilesPath });
	const leaving = new AbortController();

	fetchMock.mockImplementation(() => {
		leaving.abort();

		return Promise.resolve(new Response('Busy', { status: 500 }));
	});

	expect(await store.getTile(getRequest('1'), leaving.signal)).toBeUndefined();

	fetchMock.mockImplementation(() => Promise.resolve(new Response(image)));

	expect(await store.getTile(getRequest('2'), signal)).toEqual(image);
	expect(onFailure).not.toHaveBeenCalled();
});

test('leaves only the source that failed alone', async () => {
	const image = await drawTile(128);

	fetchMock.mockImplementation((url) =>
		Promise.resolve(
			url.startsWith('https://tiles.test')
				? new Response('Busy', { status: 500 })
				: new Response(image),
		),
	);

	const store = createTileStore({ onFailure, tilesPath });
	const other = getRequest('2').map((tile) => ({ ...tile, url: 'https://other.test/2' }));

	expect(await store.getTile(getRequest('1'), signal)).toBeUndefined();
	expect(await store.getTile(other, signal)).toEqual(image);
});

test('fills a missing tile from the closest wider tile that has imagery', async () => {
	const wide = await drawColumns((column) => (column >= 128 ? [255, 0, 0, 255] : [0, 0, 255, 255]));

	fetchMock.mockImplementation((url) =>
		Promise.resolve(
			url.endsWith('wide')
				? new Response(wide)
				: new Response('<!DOCTYPE HTML><title>404 Not Found</title>', { status: 200 }),
		),
	);

	const region = { height: 64, left: 192, top: 0, width: 64 };
	const [tile] = getRequest('close');
	const widerTiles = ['middle', 'wide'].map((name) => ({
		path: `survey/${name}`,
		region,
		url: `https://tiles.test/${name}`,
	}));

	const filled = await createTileStore({ onFailure, tilesPath }).getTile(
		[{ ...tile!, widerTiles }],
		signal,
	);
	const { data, info } = await openImageSource(filled ?? new Uint8Array())
		.raw()
		.toBuffer({ resolveWithObject: true });

	expect([info.width, info.height]).toEqual([256, 256]);
	expect([...data.subarray(0, 3)]).toEqual([255, 0, 0]);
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

	const stacked = await createTileStore({ onFailure, tilesPath }).getTile(
		['first', 'second', 'third'].flatMap((name) => getRequest(name)),
		signal,
	);

	expect([
		...(await openImageSource(stacked ?? new Uint8Array())
			.raw()
			.toBuffer()),
	]).toEqual([...red, ...green, ...blue]);
});

test('clears what lies outside the outline, and keeps the saved tile whole', async () => {
	const image = await drawTile(255);

	fetchMock.mockImplementation(() => Promise.resolve(new Response(image)));

	const outline = [
		{ x: -10, y: -10 },
		{ x: 128, y: -10 },
		{ x: 128, y: 300 },
		{ x: -10, y: 300 },
	];
	const store = createTileStore({ onFailure, tilesPath });
	const clipped = await store.getTile(
		getRequest('1').map((tile) => ({ ...tile, outline })),
		signal,
	);
	const pixels = await openImageSource(clipped ?? new Uint8Array())
		.raw()
		.toBuffer();

	expect(pixels[100 * 4 + 3]).toBe(255);
	expect(pixels[200 * 4 + 3]).toBe(0);
	expect(await store.getTile(getRequest('1'), signal)).toEqual(image);
	expect(fetchMock).toHaveBeenCalledTimes(1);
});
