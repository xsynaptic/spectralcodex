import type { TilePosition } from '@spectralcodex/shared/map-tiles';
import type { RasterEdition } from '@spectralcodex/shared/schemas';

import { getTilesWithin, tileSize } from '@spectralcodex/shared/map-tiles';
import { createProgress } from '@xsynaptic/astro-scripts';
import fs from 'node:fs/promises';
import path from 'node:path';
import pLimit from 'p-limit';
import * as R from 'remeda';

import type { Photo } from '#raster-layers/photo-catalog.ts';
import type { DownloadOptions } from '#shared/downloads.ts';

import { businessMaps } from '#raster-layers/business-maps.ts';
import { parsePhotos } from '#raster-layers/photo-catalog.ts';
import { readTilePixels } from '#raster-layers/tiles.ts';
import { topographicMaps } from '#raster-layers/topographic-maps.ts';
import { createDownloads } from '#shared/downloads.ts';

export interface PhotoCoverage extends RasterEdition {
	cells: Array<TilePosition>;
}

interface CoverageRule {
	isCovered: (pixels: Uint8Array, index: number) => boolean;
	minShare: number;
	zooms: Array<number>;
}

const baseUrl = 'https://gis.sinica.edu.tw';

export const sinicaTileUrl = '{tileSet}-{z}-{x}-{y}';

const regions = [
	'changhua',
	'chiayi',
	'hsinchu',
	'hualien',
	'kaohsiung',
	'keelung',
	'kinmen',
	'penghu',
	'pingtung',
	'taichung',
	'tainan',
	'taipei',
	'taoyuan',
	'yilan',
	'ls',
];

const maxConcurrentRequests = 4;
const cellZoom = 14;
const whiteMarginLevel = 245;
const blackMarginLevel = 5;

function isPhotoPixel(pixels: Uint8Array, index: number) {
	const [red = 0, green = 0, blue = 0, alpha = 0] = pixels.subarray(index * 4, index * 4 + 4);
	const isMargin =
		Math.min(red, green, blue) >= whiteMarginLevel ||
		Math.max(red, green, blue) <= blackMarginLevel;

	return alpha > 0 && !isMargin;
}

function isVisiblePixel(pixels: Uint8Array, index: number) {
	return (pixels[index * 4 + 3] ?? 0) > 0;
}

const photoRule: CoverageRule = {
	isCovered: isPhotoPixel,
	minShare: 0.05,
	zooms: [11, 12, 13, 14],
};
const mapRule: CoverageRule = { ...photoRule, zooms: [8] };
const businessMapRule: CoverageRule = { isCovered: isVisiblePixel, minShare: 0, zooms: [cellZoom] };

function getCoveredCells(
	{ column, row, zoom }: TilePosition,
	pixels: Uint8Array,
	{ isCovered, minShare }: CoverageRule,
) {
	const cellsPerSide = 2 ** (cellZoom - zoom);
	const cellSize = tileSize / cellsPerSide;
	const counts = new Uint32Array(cellsPerSide ** 2);

	for (let index = 0; index < tileSize ** 2; index++) {
		if (!isCovered(pixels, index)) continue;

		const cellColumn = Math.floor((index % tileSize) / cellSize);
		const cellRow = Math.floor(index / tileSize / cellSize);
		const cell = cellRow * cellsPerSide + cellColumn;

		counts[cell] = (counts[cell] ?? 0) + 1;
	}

	const cells: Array<TilePosition> = [];

	for (const [index, count] of counts.entries()) {
		if (count === 0 || count < cellSize ** 2 * minShare) continue;

		cells.push({
			column: column * cellsPerSide + (index % cellsPerSide),
			row: row * cellsPerSide + Math.floor(index / cellsPerSide),
			zoom: cellZoom,
		});
	}

	return cells;
}

export function createPhotoSource(options: DownloadOptions) {
	const downloads = createDownloads(options);
	const limit = pLimit(maxConcurrentRequests);

	async function loadCells({ id, tileSet }: Photo, tile: TilePosition, rule: CoverageRule) {
		const position = [tile.zoom, tile.column, tile.row].join('-');
		const name = path.join('photos', id, position);
		const url = `${tileSet}-${position}`;
		const filePath = await limit(() => downloads.loadTile(name, url, readTilePixels));
		const bytes = await fs.readFile(filePath);

		return bytes.length > 0 ? getCoveredCells(tile, await readTilePixels(bytes), rule) : [];
	}

	async function findCoverage(photo: Photo, rule: CoverageRule): Promise<PhotoCoverage> {
		for (const zoom of rule.zooms) {
			const tiles = getTilesWithin(photo.bounds, zoom);
			const cells = await Promise.all(tiles.map((tile) => loadCells(photo, tile, rule)));

			if (cells.some(({ length }) => length > 0)) return { ...photo, cells: cells.flat() };
		}

		return { ...photo, cells: [] };
	}

	async function loadCatalog() {
		const photos: Array<Photo> = [];

		for (const region of regions) {
			const filePath = await downloads.loadFile(
				path.join('photo-catalogs', `${region}.xml`),
				`${baseUrl}/${region}/wmts?SERVICE=WMTS&REQUEST=GetCapabilities`,
			);

			photos.push(...parsePhotos(await fs.readFile(filePath, 'utf8')));
		}

		return R.uniqueBy(photos, ({ id }) => id);
	}

	async function findAllCoverage(photos: Array<Photo>, rule: CoverageRule) {
		const progress = createProgress({ label: 'Finding coverage', total: photos.length });
		const coverage: Array<PhotoCoverage> = [];

		for (const photo of photos) {
			coverage.push(await findCoverage(photo, rule));
			progress.tick();
		}

		progress.succeed();

		return coverage;
	}

	return {
		loadBusinessMaps() {
			return findAllCoverage(businessMaps, businessMapRule);
		},
		loadMaps() {
			return findAllCoverage(topographicMaps, mapRule);
		},
		async loadPhotos() {
			return findAllCoverage(await loadCatalog(), photoRule);
		},
	};
}
