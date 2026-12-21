import { fromFile } from 'geotiff';
import fs from 'node:fs/promises';
import path from 'node:path';
import { $ } from 'zx';

import type { Grid } from '#data-layers/grid.ts';
import type { DownloadOptions } from '#shared/downloads.ts';

import { createDownloads } from '#shared/downloads.ts';
import { isExistingFile } from '#shared/files.ts';

const ghslUrl = 'https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL';
const ghslTile = 'V1_0_R7_C31';

const mainIsland = { east: 122.05, north: 25.35, south: 21.85, west: 120 };

export function createGhslSource(options: DownloadOptions) {
	type GhslProduct = 'BUILT_S' | 'BUILT_S_NRES' | 'POP';
	const { sourcePath } = options;
	const downloads = createDownloads({ ...options, timeoutMs: 300_000 });

	async function loadTiff(product: GhslProduct) {
		const name = `GHS_${product}_E1975_GLOBE_R2023A_4326_3ss`;
		const fileName = `${name}_${ghslTile}`;
		const filePath = path.join(sourcePath, `${fileName}.tif`);

		if (await isExistingFile(filePath)) return filePath;

		const family = `GHS_${product === 'POP' ? 'POP' : 'BUILT_S'}_GLOBE_R2023A`;
		const zipPath = await downloads.loadFile(
			`${fileName}.zip`,
			`${ghslUrl}/${family}/${name}/V1-0/tiles/${fileName}.zip`,
		);

		await $`unzip -oq ${zipPath} ${fileName}.tif -d ${sourcePath}`;
		await fs.rm(zipPath);

		return filePath;
	}

	async function loadGrid(product: GhslProduct) {
		const tiff = await fromFile(await loadTiff(product));
		const image = await tiff.getImage();
		const [west = 0, north = 0] = image.getOrigin();
		const [step = 0] = image.getResolution();
		const left = Math.round((mainIsland.west - west) / step);
		const top = Math.round((north - mainIsland.north) / step);
		const width = Math.round((mainIsland.east - mainIsland.west) / step);
		const height = Math.round((mainIsland.north - mainIsland.south) / step);
		const values = await image.readRasters({
			interleave: true,
			window: [left, top, left + width, top + height],
		});

		await tiff.close();

		const grid: Grid = { height, north: north - top * step, step, west: west + left * step, width };

		return { grid, values: values as ArrayLike<number> };
	}

	return { loadGrid };
}
