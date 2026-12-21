import { tileZoomOffset } from '@spectralcodex/shared/map-tiles';

import type { RasterLayer, RasterPhoto } from '#layers/layers-raster-query.ts';
import type { RasterChoices } from '#layers/layers-saved.ts';

interface Lookup<Item> {
	data?: Array<Item> | undefined;
	isError: boolean;
}

interface RasterSituation {
	choices: RasterChoices;
	layers: Lookup<RasterLayer>;
	zoom: number;
}

export const rasterNotices = {
	blank: 'Nothing at the center of the view.',
	empty: 'Nothing available here.',
	loading: 'Looking for old maps and aerial photos…',
	looking: 'Checking the center of the view…',
	lookupFailed: 'Could not look up this place.',
	nearest: 'Nearest to',
	zoomIn: 'Zoom in to see this layer.',
} as const;

function fillYear(url: string, year: number) {
	return url.replace('{year}', () => String(year));
}

export function getMinMapZoom({ minZoom }: RasterLayer) {
	return minZoom - tileZoomOffset;
}

function getChosen({ choices, layers, zoom }: RasterSituation) {
	const { isOn, layerId, year } = choices;
	const layer = layers.data?.find(({ id }) => id === layerId) ?? layers.data?.[0];

	if (!isOn || !layer || year === undefined) return;

	return { isInRange: zoom >= getMinMapZoom(layer), layer, year };
}

function getLayersNotice({ data: layers, isError }: Lookup<RasterLayer>) {
	if (isError) return rasterNotices.lookupFailed;
	if (!layers) return rasterNotices.loading;
	if (layers.length === 0) return rasterNotices.empty;

	return;
}

function getYearLabel({ years }: RasterLayer, chosenYear: number) {
	return years.find(({ year }) => year === chosenYear)?.label ?? String(chosenYear);
}

function getPhotosNotice(
	{ data: photos, isError }: Lookup<RasterPhoto>,
	{ isInRange, layer, year }: { isInRange: boolean; layer: RasterLayer; year: number },
) {
	if (!isInRange) return rasterNotices.zoomIn;
	if (isError) return rasterNotices.lookupFailed;
	if (!photos) return rasterNotices.looking;

	const [photo, ...others] = photos;

	if (!photo) return rasterNotices.blank;

	const title = others.length > 0 ? '' : photo.note;

	return photo.year === year
		? title
		: `${rasterNotices.nearest} ${getYearLabel(layer, year)}: ${title}`;
}

export function getRasterCenterUrl(situation: RasterSituation) {
	const chosen = getChosen(situation);

	return chosen?.isInRange ? fillYear(chosen.layer.centerUrl, chosen.year) : undefined;
}

function getTileUrl({ tileUrl }: RasterLayer, topId: string | undefined, year: number) {
	const yearUrl = fillYear(tileUrl, year);

	return topId ? `${yearUrl}?top=${topId}` : yearUrl;
}

export function getRasterView({
	photos,
	...situation
}: RasterSituation & { photos: Lookup<RasterPhoto> }) {
	const chosen = getChosen(situation);
	const layersNotice = getLayersNotice(situation.layers);

	if (!chosen) return { notice: layersNotice };

	const { isInRange, layer, year: chosenYear } = chosen;
	const { topId } = situation.choices;
	const firstPhoto = photos.data?.[0];
	const isChosenYearListed = layer.years.some(({ year }) => year === chosenYear);

	return {
		notice: layersNotice ?? getPhotosNotice(photos, chosen),
		shown: {
			isInRange,
			layer,
			tileUrl: getTileUrl(layer, topId, chosenYear),
			topPhoto: photos.data?.find(({ id }) => id === topId) ?? firstPhoto,
			year: isChosenYearListed ? chosenYear : firstPhoto?.year,
		},
	};
}
