import type { GeneralGcpTransformer } from '@allmaps/transform';
import type { TilePosition } from '@spectralcodex/shared/map-tiles';

import { writeFileAtomic } from '@spectralcodex/shared/files';
import { getTilePoint, tileSize } from '@spectralcodex/shared/map-tiles';
import { openImageSource } from '@xsynaptic/astro-image-pipeline/node';
import { createProgress, log } from '@xsynaptic/astro-scripts';
import path from 'node:path';

import type { MapScan } from '#raster-layers/business-map-scans.ts';
import type { PhotoCoverage } from '#raster-layers/photo-source.ts';

import { replaceTiles } from '#raster-layers/edition-tiles.ts';
import { fitScan } from '#raster-layers/scan-fit.ts';
import { isExistingFile } from '#shared/files.ts';

interface Image {
	height: number;
	pixels: Uint8Array;
	width: number;
}

interface Point {
	x: number;
	y: number;
}

interface ScanTile extends TilePosition {
	pixels: Uint8Array;
}

interface ScanPaths {
	layerPath: string;
	scansPath: string;
}

const maxStretch = 1.6;
const sharpestZoom = 18;
const cellZoom = 14;
const channels = 4;

async function readInset(filePath: string, outline: MapScan['outline']): Promise<Image> {
	const { height, width } = await openImageSource(filePath).metadata();
	const corners = outline.map((corner) => corner.join(',')).join(' ');
	const size = `width="${String(width)}" height="${String(height)}"`;
	const mask = `<svg xmlns="http://www.w3.org/2000/svg" ${size}><polygon points="${corners}"/></svg>`;

	const pixels = await openImageSource(filePath)
		.ensureAlpha()
		.composite([{ blend: 'dest-in', input: Buffer.from(mask) }])
		.raw()
		.toBuffer();

	return { height, pixels, width };
}

function getPixelIndex({ height, pixels, width }: Image, { x, y }: Point) {
	const left = Math.floor(x);
	const top = Math.floor(y);

	if (left < 0 || top < 0 || left >= width - 1 || top >= height - 1) return;

	const index = (top * width + left) * channels;

	return pixels[index + 3] === 0 ? undefined : index;
}

function blendPixels({ pixels, width }: Image, { x, y }: Point, index: number) {
	const across = x - Math.floor(x);
	const down = y - Math.floor(y);

	function blendRow(start: number) {
		return (pixels[start] ?? 0) * (1 - across) + (pixels[start + channels] ?? 0) * across;
	}

	return Math.round(blendRow(index) * (1 - down) + blendRow(index + width * channels) * down);
}

function drawTile(inset: Image, transformer: GeneralGcpTransformer, position: TilePosition) {
	const pixels = new Uint8Array(tileSize ** 2 * channels);
	let isDrawn = false;

	for (let index = 0; index < tileSize ** 2; index++) {
		const [x, y] = transformer.transformForward([
			position.column + ((index % tileSize) + 0.5) / tileSize,
			position.row + (Math.floor(index / tileSize) + 0.5) / tileSize,
		]);
		const from = { x, y };
		const fromIndex = getPixelIndex(inset, from);

		if (fromIndex === undefined) continue;

		isDrawn = true;

		for (let channel = 0; channel < channels; channel++) {
			pixels[index * channels + channel] = blendPixels(inset, from, fromIndex + channel);
		}
	}

	return isDrawn ? pixels : undefined;
}

function drawSharpestTiles(inset: Image, { outline, points }: Pick<MapScan, 'outline' | 'points'>) {
	const controlPoints = points.map(({ pixel, place }) => {
		const [latitude, longitude] = place;
		const { x, y } = getTilePoint({ latitude, longitude }, sharpestZoom);

		return { destination: pixel, source: [x, y] satisfies [number, number] };
	});
	const transformer = fitScan(outline, controlPoints, maxStretch);
	const seen = new Set<string>();
	const tiles: Array<ScanTile> = [];
	const queue = controlPoints.map(({ source }): TilePosition => ({
		column: Math.floor(source[0]),
		row: Math.floor(source[1]),
		zoom: sharpestZoom,
	}));

	for (let position = queue.pop(); position; position = queue.pop()) {
		const { column, row } = position;
		const key = [column, row].join('/');

		if (seen.has(key)) continue;

		seen.add(key);

		const pixels = drawTile(inset, transformer, position);

		if (!pixels) continue;

		tiles.push({ ...position, pixels });
		queue.push(
			{ ...position, column: column - 1 },
			{ ...position, column: column + 1 },
			{ ...position, row: row - 1 },
			{ ...position, row: row + 1 },
		);
	}

	return tiles;
}

function joinTiles(tiles: Array<ScanTile>) {
	const rowLength = tileSize * channels;
	const joined = new Uint8Array(rowLength * tileSize * 4);

	for (const { column, pixels, row } of tiles) {
		const left = (column % 2) * rowLength;
		const top = (row % 2) * tileSize;

		for (let line = 0; line < tileSize; line++) {
			const source = pixels.subarray(line * rowLength, (line + 1) * rowLength);

			joined.set(source, (top + line) * rowLength * 2 + left);
		}
	}

	return joined;
}

async function shrinkTiles(tiles: Array<ScanTile>) {
	const parents = Map.groupBy(tiles, ({ column, row }) =>
		[Math.floor(column / 2), Math.floor(row / 2)].join('/'),
	);
	const size = tileSize * 2;

	return Promise.all(
		[...parents].map(async ([key, children]): Promise<ScanTile> => {
			const [column = 0, row = 0] = key.split('/').map(Number);
			const pixels = await openImageSource(joinTiles(children), {
				raw: { channels, height: size, width: size },
			})
				.resize(tileSize, tileSize)
				.raw()
				.toBuffer();

			return { column, pixels: new Uint8Array(pixels), row, zoom: (children[0]?.zoom ?? 0) - 1 };
		}),
	);
}

async function saveTile({ column, pixels, row, zoom }: ScanTile, editionPath: string) {
	const bytes = await openImageSource(pixels, {
		raw: { channels, height: tileSize, width: tileSize },
	})
		.webp({ quality: 85 })
		.toBuffer();

	await writeFileAtomic(path.join(editionPath, [zoom, column, row].join('/')), bytes);
}

async function placeScan(
	{ file, id, outline, points, title, year }: MapScan,
	{ layerPath, scansPath }: ScanPaths,
): Promise<PhotoCoverage> {
	const inset = await readInset(path.join(scansPath, file), outline);
	const editionPath = path.join(layerPath, id);
	let tiles = drawSharpestTiles(inset, { outline, points });

	await replaceTiles(editionPath, async (folderPath) => {
		await Promise.all(tiles.map((tile) => saveTile(tile, folderPath)));

		for (let zoom = sharpestZoom; zoom > cellZoom; zoom--) {
			tiles = await shrinkTiles(tiles);
			await Promise.all(tiles.map((tile) => saveTile(tile, folderPath)));
		}
	});

	return {
		cells: tiles.map(({ column, row, zoom }) => ({ column, row, zoom })),
		id,
		note: `${title} (${String(year)})`,
		year,
		yearLabel: String(year),
	};
}

async function skipMissingScans(scans: Array<MapScan>, scansPath: string) {
	const scansByFile = Map.groupBy(scans, (scan) => scan.file);
	const found: Array<MapScan> = [];

	for (const [file, insets] of scansByFile) {
		if (await isExistingFile(path.join(scansPath, file))) {
			found.push(...insets);
			continue;
		}

		const ids = insets.map(({ id }) => id).join(', ');

		log.warn(`No scan at ${path.join(scansPath, file)}, so these are left out: ${ids}`);
	}

	return found;
}

export async function placeScans(
	scans: Array<MapScan>,
	{ signal, ...paths }: ScanPaths & { signal: AbortSignal },
) {
	const foundScans = await skipMissingScans(scans, paths.scansPath);

	const progress = createProgress({ label: 'Placing scans', total: foundScans.length });
	const coverage: Array<PhotoCoverage> = [];

	for (const scan of foundScans) {
		signal.throwIfAborted();
		coverage.push(await placeScan(scan, paths));
		progress.tick();
	}

	progress.succeed();

	return coverage;
}
