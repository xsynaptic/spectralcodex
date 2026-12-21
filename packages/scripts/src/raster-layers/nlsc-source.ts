import type { TilePosition } from '@spectralcodex/shared/map-tiles';

import { createProgress } from '@xsynaptic/astro-scripts';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import type { DownloadOptions } from '#raster-layers/downloads.ts';
import type { YearImagery } from '#raster-layers/tiles.ts';

import { createDownloads } from '#raster-layers/downloads.ts';
import { getTiles, readTileAlpha, readTilePixels } from '#raster-layers/tiles.ts';

const tileBaseUrl = 'https://wmts.nlsc.gov.tw/wmts';
const capabilitiesUrl = `${tileBaseUrl}?SERVICE=WMTS&REQUEST=GetCapabilities&VERSION=1.0.0`;
const sheetListUrl =
	'https://ws.moi.gov.tw/Download.ashx?u=LzAwMS9VcGxvYWQvT2xkRmlsZV9OTFNDL3VwbG9hZGZpbGUvTlczMDcwMTQucGRm&n=TlczMDcwMTQucGRm';

const delayMs = 1000;

export const oldAerialPhotoLayer = 'PHOTO1';
export const nlscTileUrl = [
	tileBaseUrl,
	'{tileSet}',
	'default/GoogleMapsCompatible',
	'{z}',
	'{y}',
	'{x}',
].join('/');

export function getEditionId(year: number) {
	return String(year).padStart(3, '0');
}

export function getMapLayer(year: number) {
	return `TOPO05KPHOTO_${getEditionId(year)}`;
}

function getTileDownload(layer: string, { column, row, zoom }: TilePosition) {
	return {
		name: path.join('tiles', layer, `${[zoom, row, column].join('-')}.png`),
		url: [tileBaseUrl, layer, 'default/GoogleMapsCompatible', zoom, row, column].join('/'),
	};
}

export function createNlscSource(options: DownloadOptions) {
	const downloads = createDownloads(options);

	async function downloadMissingTiles(layers: Array<string>) {
		const missing: Array<{ name: string; url: string }> = [];

		for (const layer of layers) {
			for (const tile of getTiles()) {
				const download = getTileDownload(layer, tile);

				if (!(await downloads.isSaved(download.name))) missing.push(download);
			}
		}

		if (missing.length === 0) return;

		const progress = createProgress({ label: 'Downloading tiles', total: missing.length });

		for (const { name, url } of missing) {
			await downloads.loadTile(name, url, readTilePixels);
			progress.tick();
			await delay(delayMs, undefined, { signal: options.signal });
		}

		progress.succeed();
	}

	async function readTiles(layer: string) {
		return Promise.all(
			getTiles().map(async (tile) => {
				const { name, url } = getTileDownload(layer, tile);
				const filePath = await downloads.loadTile(name, url, readTilePixels);

				return { ...tile, alpha: await readTileAlpha(await fs.readFile(filePath)) };
			}),
		);
	}

	async function loadYears() {
		const capabilities = await fs.readFile(
			await downloads.loadFile('capabilities.xml', capabilitiesUrl),
			'utf8',
		);
		const matches = capabilities.matchAll(
			/<ows:Identifier>TOPO05KPHOTO_(?<year>\d{3})<\/ows:Identifier>/g,
		);

		return [...matches].map((match) => Number(match.groups?.year)).toSorted((a, b) => a - b);
	}

	return {
		async loadImagery() {
			const years = await loadYears();

			await downloadMissingTiles([oldAerialPhotoLayer, ...years.map((year) => getMapLayer(year))]);

			return {
				maps: await Promise.all(
					years.map(async (year): Promise<YearImagery> => ({
						tiles: await readTiles(getMapLayer(year)),
						year,
					})),
				),
				oldAerialPhoto: await readTiles(oldAerialPhotoLayer),
			};
		},
		loadSheetListPdf() {
			return downloads.loadFile('sheet-list.pdf', sheetListUrl);
		},
	};
}
