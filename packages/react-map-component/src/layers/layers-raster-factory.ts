import { tileZoomOffset } from '@spectralcodex/shared/map-tiles';
import * as R from 'remeda';

import type { RasterLayer } from '#layers/layers-raster-query.ts';
import type { RasterChoices } from '#layers/layers-saved.ts';

interface RasterSituation {
	choices: RasterChoices;
	layers: { data?: Array<RasterLayer> | undefined; isError: boolean };
	zoom: number;
}

// fallow-ignore-next-line test-only-export -- The tests name the notice they expect without copying its text
export const rasterNotices = {
	empty: 'Nothing available here.',
	lookupFailed: 'Could not look up this place.',
	zoomIn: 'Zoom in to see this layer.',
} as const;

export function getMinMapZoom({ minZoom }: RasterLayer) {
	return minZoom - tileZoomOffset;
}

// Follows the dev server, which draws the nearest year and puts the picked photo, or else the first by ID, on top
function findShownYear({ years }: RasterLayer, { topId, year: chosenYear }: RasterChoices) {
	if (chosenYear === undefined) return years[0];

	const nearest = R.firstBy(years, ({ year }) => Math.abs(year - chosenYear));
	const photos = years.filter(({ year }) => year === nearest?.year);

	return photos.find(({ id }) => id === topId) ?? photos[0];
}

function getTileUrl(
	{ tileUrl }: RasterLayer,
	{ isOn, topId }: RasterChoices,
	year: number | undefined,
) {
	if (!isOn || year === undefined) return;

	const yearUrl = tileUrl.replace('{year}', () => String(year));

	return topId ? `${yearUrl}?top=${topId}` : yearUrl;
}

function getNotice({ layers, zoom }: RasterSituation, layer: RasterLayer | undefined) {
	if (layers.isError) return rasterNotices.lookupFailed;
	if (!layers.data) return;
	if (!layer) return rasterNotices.empty;

	return zoom < getMinMapZoom(layer) ? rasterNotices.zoomIn : undefined;
}

export function getRasterView(situation: RasterSituation) {
	const { choices, layers } = situation;
	const layer = layers.data?.find(({ id }) => id === choices.layerId) ?? layers.data?.[0];
	const notice = getNotice(situation, layer);

	if (!layer) return { notice };

	const shownYear = findShownYear(layer, choices);

	return {
		layer,
		notice,
		shownYear,
		tileUrl: getTileUrl(layer, choices, choices.year ?? shownYear?.year),
	};
}
