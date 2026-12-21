import { writeFileAtomic } from '@spectralcodex/shared/files';
import { createProgress, UserError } from '@xsynaptic/astro-scripts';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import type { Tile, YearImagery } from '#orthophoto-coverage/tiles.ts';

import { getTiles, readTileAlpha, tileZoom } from '#orthophoto-coverage/tiles.ts';
import { isExistingFile } from '#shared/files.ts';

const tileBaseUrl = 'https://wmts.nlsc.gov.tw/wmts';
const capabilitiesUrl = `${tileBaseUrl}?SERVICE=WMTS&REQUEST=GetCapabilities&VERSION=1.0.0`;
const sheetListUrl =
	'https://ws.moi.gov.tw/Download.ashx?u=LzAwMS9VcGxvYWQvT2xkRmlsZV9OTFNDL3VwbG9hZGZpbGUvTlczMDcwMTQucGRm&n=TlczMDcwMTQucGRm';

const timeoutMs = 60_000;
const delayMs = 1000;

function getMapLayer(editionId: string) {
	return `TOPO05KPHOTO_${editionId}`;
}

function getTileUrl(layer: string, position: Record<'column' | 'row' | 'zoom', number | string>) {
	const { column, row, zoom } = position;

	return [tileBaseUrl, layer, 'default/GoogleMapsCompatible', zoom, row, column].join('/');
}

const templatePosition = { column: '{x}', row: '{y}', zoom: '{z}' };

export const tileUrlTemplates = {
	currentPhoto: getTileUrl('PHOTO2', templatePosition),
	maps: getTileUrl(getMapLayer('{edition}'), templatePosition),
};

export function getEditionId(year: number) {
	return String(year).padStart(3, '0');
}

export function createSource({ signal, sourcePath }: { signal: AbortSignal; sourcePath: string }) {
	async function fetchBytes(url: string) {
		const response = await fetch(url, {
			signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
		});

		if (!response.ok) throw new UserError(`${url} responded ${String(response.status)}`);

		return new Uint8Array(await response.arrayBuffer());
	}

	async function loadFile(name: string, url: string) {
		const filePath = path.join(sourcePath, name);

		if (!(await isExistingFile(filePath))) await writeFileAtomic(filePath, await fetchBytes(url));

		return filePath;
	}

	function getTilePath(year: number, { column, row }: Tile) {
		const fileName = `${[tileZoom, row, column].join('-')}.png`;

		return path.join(sourcePath, 'tiles', getMapLayer(getEditionId(year)), fileName);
	}

	async function downloadMissingTiles(years: Array<number>) {
		const missing: Array<{ filePath: string; url: string }> = [];

		for (const year of years) {
			for (const tile of getTiles()) {
				const filePath = getTilePath(year, tile);

				if (await isExistingFile(filePath)) continue;

				const url = getTileUrl(getMapLayer(getEditionId(year)), { ...tile, zoom: tileZoom });

				missing.push({ filePath, url });
			}
		}

		if (missing.length === 0) return;

		const progress = createProgress({ label: 'Downloading tiles', total: missing.length });

		for (const { filePath, url } of missing) {
			const bytes = await fetchBytes(url);

			// An error page sent with a success status fails to decode here, before it is saved
			await readTileAlpha(bytes);
			await writeFileAtomic(filePath, bytes);
			progress.tick();
			await delay(delayMs, undefined, { signal });
		}

		progress.succeed();
	}

	async function readYearImagery(year: number): Promise<YearImagery> {
		const tiles = await Promise.all(
			getTiles().map(async (tile) => ({
				...tile,
				alpha: await readTileAlpha(await fs.readFile(getTilePath(year, tile))),
			})),
		);

		return { tiles, year };
	}

	async function loadYears() {
		const capabilities = await fs.readFile(
			await loadFile('capabilities.xml', capabilitiesUrl),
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

			await downloadMissingTiles(years);

			return Promise.all(years.map((year) => readYearImagery(year)));
		},
		loadSheetListPdf() {
			return loadFile('sheet-list.pdf', sheetListUrl);
		},
	};
}
