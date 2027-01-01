import fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { replaceTiles } from '#raster-layers/edition-tiles.ts';

async function saveTiles(folderPath: string, names: Array<string>) {
	await fs.mkdir(folderPath, { recursive: true });

	for (const name of names) await fs.writeFile(path.join(folderPath, name), name);
}

describe('replaceTiles', () => {
	let layerPath: string;
	let editionPath: string;

	beforeEach(async () => {
		layerPath = await fs.mkdtemp(path.join(tmpdir(), 'edition-tiles-'));
		editionPath = path.join(layerPath, 'pingtung-1929');
		await saveTiles(editionPath, ['first', 'second']);
	});

	afterEach(async () => {
		await fs.rm(layerPath, { force: true, recursive: true });
	});

	it('keeps every old tile when saving stops partway', async () => {
		const replacing = replaceTiles(editionPath, async (folderPath) => {
			await saveTiles(folderPath, ['third']);
			throw new Error('stopped');
		});

		await expect(replacing).rejects.toThrow('stopped');
		expect(await fs.readdir(editionPath)).toEqual(['first', 'second']);
	});

	it('leaves out tiles of a run that stopped partway and of the one it replaces', async () => {
		await saveTiles(`${editionPath}.new`, ['abandoned']);
		await replaceTiles(editionPath, (folderPath) => saveTiles(folderPath, ['third']));

		expect(await fs.readdir(editionPath)).toEqual(['third']);
		expect(await fs.readdir(layerPath)).toEqual(['pingtung-1929']);
	});
});
