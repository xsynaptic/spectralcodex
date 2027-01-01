import { openImageSource } from '@xsynaptic/astro-image-pipeline/node';
import { log } from '@xsynaptic/astro-scripts';
import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as R from 'remeda';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import type { MapScan } from '#raster-layers/business-map-scans.ts';

import { placeScans } from '#raster-layers/scan-tiles.ts';

const scan: MapScan = {
	file: 'found.png',
	id: 'found-1929',
	outline: [
		[0, 0],
		[100, 0],
		[100, 100],
		[0, 100],
	],
	points: [
		{ landmark: 'Northwest', pixel: [10, 10], place: [22.601, 120.4] },
		{ landmark: 'Northeast', pixel: [90, 10], place: [22.601, 120.401] },
		{ landmark: 'Southwest', pixel: [10, 90], place: [22.6, 120.4] },
	],
	title: 'Town',
	year: 1929,
};

let folderPath: string;

beforeEach(async () => {
	folderPath = await fs.mkdtemp(path.join(tmpdir(), 'scan-tiles-'));
	vi.spyOn(console, 'log').mockImplementation(R.doNothing());
});

afterEach(async () => {
	vi.restoreAllMocks();
	await fs.rm(folderPath, { force: true, recursive: true });
});

test('places the scans it has, and keeps the saved tiles of a town whose scan is missing', async () => {
	const warn = vi.spyOn(log, 'warn').mockImplementation(R.doNothing());
	const layerPath = path.join(folderPath, 'tiles');
	const scansPath = path.join(folderPath, 'scans');
	const savedTile = path.join(layerPath, 'missing-1929', 'tile');

	await fs.mkdir(path.dirname(savedTile), { recursive: true });
	await fs.writeFile(savedTile, 'saved');
	await fs.mkdir(scansPath);
	await openImageSource(new Uint8Array(100 * 100 * 3).fill(128), {
		raw: { channels: 3, height: 100, width: 100 },
	})
		.png()
		.toFile(path.join(scansPath, 'found.png'));

	const coverage = await placeScans([{ ...scan, file: 'missing.png', id: 'missing-1929' }, scan], {
		layerPath,
		scansPath,
		signal: new AbortController().signal,
	});

	expect(coverage.map(({ id }) => id)).toEqual(['found-1929']);
	expect(coverage[0]?.cells.length).toBeGreaterThan(0);
	expect(await fs.readdir(path.join(layerPath, 'found-1929'))).toEqual([
		'14',
		'15',
		'16',
		'17',
		'18',
	]);
	expect(await fs.readFile(savedTile, 'utf8')).toBe('saved');
	expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('missing-1929'));
});
