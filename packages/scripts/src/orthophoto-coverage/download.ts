import { createProgress, UserError } from '@xsynaptic/astro-scripts';
import fs from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import type { Tile } from '#orthophoto-coverage/tiles.ts';

import { getTiles, readTileAlpha, tileZoom } from '#orthophoto-coverage/tiles.ts';
import { isExistingFile } from '#shared/files.ts';

export const tileBaseUrl = 'https://wmts.nlsc.gov.tw/wmts';

const capabilitiesUrl = `${tileBaseUrl}?SERVICE=WMTS&REQUEST=GetCapabilities&VERSION=1.0.0`;
const sheetListUrl =
	'https://ws.moi.gov.tw/Download.ashx?u=LzAwMS9VcGxvYWQvT2xkRmlsZV9OTFNDL3VwbG9hZGZpbGUvTlczMDcwMTQucGRm&n=TlczMDcwMTQucGRm';

const timeoutMs = 60_000;
const delayMs = 1000;

export function getLayerId(edition: string) {
	return `TOPO05KPHOTO_${edition}`;
}

function getYearLayerId(year: number) {
	return getLayerId(String(year).padStart(3, '0'));
}

export function getTilePath(sourcePath: string, year: number, { column, row }: Tile) {
	const fileName = `${[tileZoom, row, column].join('-')}.png`;

	return path.join(sourcePath, 'tiles', getYearLayerId(year), fileName);
}

async function fetchBytes(url: string, signal: AbortSignal) {
	const response = await fetch(url, {
		signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
	});

	if (!response.ok) throw new UserError(`${url} responded ${String(response.status)}`);

	return new Uint8Array(await response.arrayBuffer());
}

export async function saveFile(filePath: string, contents: string | Uint8Array) {
	const temporary = `${filePath}.tmp`;

	await fs.mkdir(path.dirname(filePath), { recursive: true });
	await fs.writeFile(temporary, contents);
	await fs.rename(temporary, filePath);
}

async function loadFile(filePath: string, url: string, signal: AbortSignal) {
	if (!(await isExistingFile(filePath))) await saveFile(filePath, await fetchBytes(url, signal));

	return filePath;
}

export async function loadLayerYears(sourcePath: string, signal: AbortSignal) {
	const filePath = path.join(sourcePath, 'capabilities.xml');
	const capabilities = await fs.readFile(await loadFile(filePath, capabilitiesUrl, signal), 'utf8');
	const matches = capabilities.matchAll(
		/<ows:Identifier>TOPO05KPHOTO_(?<year>\d{3})<\/ows:Identifier>/g,
	);

	return [...matches].map((match) => Number(match.groups?.year)).toSorted((a, b) => a - b);
}

export function loadSheetListPdf(sourcePath: string, signal: AbortSignal) {
	return loadFile(path.join(sourcePath, 'sheet-list.pdf'), sheetListUrl, signal);
}

export async function downloadTiles(
	years: Array<number>,
	{ signal, sourcePath }: { signal: AbortSignal; sourcePath: string },
) {
	const missing: Array<{ filePath: string; url: string }> = [];

	for (const year of years) {
		for (const tile of getTiles()) {
			const filePath = getTilePath(sourcePath, year, tile);

			if (await isExistingFile(filePath)) continue;

			missing.push({
				filePath,
				url: `${tileBaseUrl}/${getYearLayerId(year)}/default/GoogleMapsCompatible/${String(tileZoom)}/${String(tile.row)}/${String(tile.column)}`,
			});
		}
	}

	if (missing.length === 0) return;

	const progress = createProgress({ label: 'Downloading tiles', total: missing.length });

	for (const { filePath, url } of missing) {
		const bytes = await fetchBytes(url, signal);

		// An error page sent with a success status fails to decode here, before it is saved
		await readTileAlpha(bytes);
		await saveFile(filePath, bytes);
		progress.tick();
		await delay(delayMs, undefined, { signal });
	}

	progress.succeed();
}
