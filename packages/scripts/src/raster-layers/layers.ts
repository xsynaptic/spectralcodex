import type {
	RasterArea,
	RasterEdition,
	RasterLayerDefinition,
} from '@spectralcodex/shared/schemas';

import { getTileBounds } from '@spectralcodex/shared/map-tiles';
import * as R from 'remeda';

import type { PhotoCoverage } from '#raster-layers/photo-source.ts';
import type { Sheet } from '#raster-layers/sheet-grid.ts';
import type { ListedEdition } from '#raster-layers/sheet-list.ts';
import type { TileAlpha, YearImagery } from '#raster-layers/tiles.ts';

import {
	getEditionId,
	getMapLayer,
	nlscTileUrl,
	oldAerialPhotoLayer,
} from '#raster-layers/nlsc-source.ts';
import { sinicaTileUrl } from '#raster-layers/photo-source.ts';
import { getMountainSheetId, getSheetCenter, getSheets } from '#raster-layers/sheet-grid.ts';
import { isImageryAt } from '#raster-layers/tiles.ts';

export const businessMapsLayerId = 'sinica-business-maps';

const lastListedYear = 97;
const yearMissingAtLowZoom = 91;

const mountainMaps = { id: 'mountain', tileSet: 'TOPO10KPHOTO' };

const aerialPhoto: RasterEdition = {
	id: '2025',
	note: '114年正射影像圖 (2025)',
	tileSet: 'PHOTO2025',
	year: 2025,
	yearLabel: '2025',
};
const oldAerialPhoto: RasterEdition = {
	id: '2003',
	note: '92-94年正射影像圖 (2003–05)',
	tileSet: oldAerialPhotoLayer,
	year: 2004,
	yearLabel: '2003–05',
};

const nlscOptions = {
	attribution: '<a href="https://maps.nlsc.gov.tw" target="_blank">NLSC</a>',
	maxZoom: 18,
	minZoom: 13,
	tileUrl: nlscTileUrl,
};

const sinicaOptions = {
	attribution:
		'<a href="https://gissrv4.sinica.edu.tw/gis/twhgis/" target="_blank">Academia Sinica</a>',
	fillsFromWiderZoom: true,
	minZoom: 12,
	tileUrl: sinicaTileUrl,
};

function getMapEdition(
	{ id, tileSet }: Pick<RasterEdition, 'id' | 'tileSet'>,
	{ mapYear, photoDate }: { mapYear: number; photoDate: string | undefined },
): RasterEdition {
	const made = `made in ${String(mapYear + 1911)}`;
	const year = photoDate ? Number(photoDate.slice(0, 4)) : mapYear + 1911;
	const note = photoDate
		? `Photo taken ${photoDate}, map ${made}`
		: `Map ${made}, photo date unknown`;

	return { id, note, tileSet, year, yearLabel: String(year) };
}

function getSheetEditions(sheet: Sheet, imagery: Array<YearImagery>, listed: Array<ListedEdition>) {
	const center = getSheetCenter(sheet);
	const editions: Array<RasterEdition> = [];

	for (const { tiles, year } of imagery) {
		const photoDate = listed.find((edition) => edition.year === year)?.photoDate;
		const isKnownFromList = photoDate !== undefined && year === yearMissingAtLowZoom;

		if (!isKnownFromList && !isImageryAt(tiles, center)) continue;

		const map = { id: getEditionId(year), tileSet: getMapLayer(year) };

		editions.push(getMapEdition(map, { mapYear: year, photoDate }));
	}

	return editions;
}

function getMountainEditions(listed: Array<ListedEdition>) {
	return listed.map(({ photoDate, year }) =>
		getMapEdition(mountainMaps, { mapYear: year, photoDate }),
	);
}

function getPhotoAreas(photos: Array<PhotoCoverage>) {
	const areas = new Map<string, RasterArea>();
	const smallestFirst = R.sortBy(photos, ({ cells }) => cells.length);

	for (const { cells, ...photo } of smallestFirst) {
		const edition: RasterEdition = R.pick(photo, ['id', 'note', 'tileSet', 'year', 'yearLabel']);

		for (const cell of cells) {
			const key = [cell.column, cell.row].join('-');
			const area = areas.get(key);

			if (area) area.editions.push(edition);
			else areas.set(key, { bounds: getTileBounds(cell), editions: [edition] });
		}
	}

	return [...areas.values()];
}

export function buildLayers({
	businessMaps,
	imagery,
	listedEditions,
	maps,
	photos,
}: {
	businessMaps: Array<PhotoCoverage>;
	imagery: { maps: Array<YearImagery>; oldAerialPhoto: Array<TileAlpha> };
	listedEditions: Array<ListedEdition>;
	maps: Array<PhotoCoverage>;
	photos: Array<PhotoCoverage>;
}): Array<RasterLayerDefinition> {
	const listedBySheet = R.groupBy(listedEditions, ({ sheetId }) => sheetId);
	const shownImagery = imagery.maps.filter(({ year }) => year <= lastListedYear);
	const sheets = getSheets();

	const landSheets = sheets.filter((sheet) =>
		imagery.maps.some(({ tiles }) => isImageryAt(tiles, getSheetCenter(sheet))),
	);

	return [
		{
			...nlscOptions,
			areas: sheets
				.map((sheet) => ({
					bounds: sheet.bounds,
					editions: [
						...getSheetEditions(sheet, shownImagery, listedBySheet[sheet.id] ?? []),
						...getMountainEditions(listedBySheet[getMountainSheetId(sheet.id)] ?? []),
					],
				}))
				.filter(({ editions }) => editions.length > 0),
			id: 'nlsc-orthophoto-maps',
			label: 'Orthophoto',
			tooltip: 'Orthophoto maps at 1:5,000 scale, and 1:10,000 in the mountains',
		},
		{
			...sinicaOptions,
			areas: getPhotoAreas(photos),
			id: 'sinica-local-photos',
			label: 'Local photos',
			maxZoom: 19,
			tooltip: 'Aerial photos of single towns and districts',
		},
		{
			...sinicaOptions,
			areas: getPhotoAreas(maps),
			id: 'sinica-topographic-map',
			label: 'Topo',
			maxZoom: 16,
			tooltip: 'Topographic maps at 1:25,000 scale',
		},
		{
			...sinicaOptions,
			areas: getPhotoAreas(businessMaps),
			attribution: `${sinicaOptions.attribution}, <a href="https://collections.nmth.gov.tw" target="_blank">NMTH</a>`,
			id: businessMapsLayerId,
			label: 'Business',
			maxZoom: 19,
			minZoom: 14,
			tooltip: 'Japanese-era business maps naming the shops of single towns',
		},
		{
			...nlscOptions,
			areas: landSheets.map((sheet) => ({
				bounds: sheet.bounds,
				editions: isImageryAt(imagery.oldAerialPhoto, getSheetCenter(sheet))
					? [oldAerialPhoto, aerialPhoto]
					: [aerialPhoto],
			})),
			id: 'nlsc-aerial-photo',
			label: 'Aerial',
			tooltip: 'Aerial photos of the whole island, older in places not photographed that year',
		},
	];
}
