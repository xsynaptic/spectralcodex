import type {
	RasterArea,
	RasterEdition,
	RasterLayerDefinition,
} from '@spectralcodex/shared/schemas';

import * as R from 'remeda';

import type { Sheet } from '#orthophoto-coverage/sheet-grid.ts';
import type { ListedEdition } from '#orthophoto-coverage/sheet-list.ts';
import type { YearImagery } from '#orthophoto-coverage/tiles.ts';

import { getSheetCenter, getSheets } from '#orthophoto-coverage/sheet-grid.ts';
import { getEditionId, tileUrlTemplates } from '#orthophoto-coverage/source.ts';
import { isImageryAt } from '#orthophoto-coverage/tiles.ts';

// The sheet list ends here, so later maps have no photo date
const latestYear = 97;

// This year's layer shows most of its sheets only at closer zooms, so its listed sheets count too
const yearMissingAtLowZoom = 91;

const sharedOptions = {
	attribution:
		'<a href="https://maps.nlsc.gov.tw" target="_blank">National Land Surveying and Mapping Center (內政部國土測繪中心)</a>',
	maxZoom: 18,
	minZoom: 13,
};

function getEdition(year: number, photoDate: string | undefined): RasterEdition {
	const id = getEditionId(year);
	const mapYear = year + 1911;

	if (!photoDate) {
		return { id, note: `Map made in ${String(mapYear)}, photo date unknown`, year: mapYear };
	}

	return {
		id,
		note: `Photo taken ${photoDate}, map made in ${String(mapYear)}`,
		year: Number(photoDate.slice(0, 4)),
	};
}

function getArea(sheet: Sheet, imagery: Array<YearImagery>, listed: Array<ListedEdition>) {
	const center = getSheetCenter(sheet);
	const editions: Array<RasterEdition> = [];

	for (const { tiles, year } of imagery) {
		const photoDate = listed.find((edition) => edition.year === year)?.photoDate;
		const isKnownFromList = photoDate !== undefined && year === yearMissingAtLowZoom;

		if (isKnownFromList || isImageryAt(tiles, center)) editions.push(getEdition(year, photoDate));
	}

	return { bounds: sheet.bounds, editions } satisfies RasterArea;
}

export function buildLayers({
	imagery,
	listedEditions,
}: {
	imagery: Array<YearImagery>;
	listedEditions: Array<ListedEdition>;
}): Array<RasterLayerDefinition> {
	const listedBySheet = R.groupBy(listedEditions, ({ sheetId }) => sheetId);
	const shownImagery = imagery.filter(({ year }) => year <= latestYear);
	const sheets = getSheets();

	return [
		{
			...sharedOptions,
			areas: sheets
				.map((sheet) => getArea(sheet, shownImagery, listedBySheet[sheet.id] ?? []))
				.filter(({ editions }) => editions.length > 0),
			id: 'nlsc-orthophoto-maps',
			keepBlankTiles: true,
			label: '1:5,000',
			tileUrl: tileUrlTemplates.maps,
			tooltip: 'Orthophoto maps at 1:5,000 scale',
		},
		{
			...sharedOptions,
			// No coverage is published for this photo, so land is wherever any year has a sheet
			areas: sheets
				.filter((sheet) => imagery.some(({ tiles }) => isImageryAt(tiles, getSheetCenter(sheet))))
				.map(({ bounds }) => ({ bounds, editions: [{ id: 'current' }] })),
			id: 'nlsc-current-photo',
			keepBlankTiles: false,
			label: 'Aerial',
			tileUrl: tileUrlTemplates.currentPhoto,
			tooltip: 'Current aerial photo',
		},
	];
}
