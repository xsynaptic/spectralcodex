import type { RasterLayer } from '@spectralcodex/react-map-component';
import type {
	RasterArea,
	RasterEdition,
	RasterLayerDefinition,
} from '@spectralcodex/shared/schemas';

import * as R from 'remeda';

import type { TileRequest } from '#dev/raster-layers/raster-layers-store.ts';

import { atlasRasterLayersPath } from '#lib/atlas/atlas-constants.ts';

type Bounds = RasterArea['bounds'];

const tilePathPattern =
	/^\/(?<layerId>[a-z\d-]+)\/(?<year>\d+)\/(?<zoom>\d+)\/(?<column>\d+)\/(?<row>\d+)$/;

function isOverlapping(first: Bounds, second: Bounds) {
	return (
		first[0] < second[2] && first[2] > second[0] && first[1] < second[3] && first[3] > second[1]
	);
}

function isCenterWithin([west, south, east, north]: Bounds, area: RasterArea) {
	const longitude = (west + east) / 2;
	const latitude = (south + north) / 2;

	return (
		longitude >= area.bounds[0] &&
		longitude < area.bounds[2] &&
		latitude >= area.bounds[1] &&
		latitude < area.bounds[3]
	);
}

function getDistance(edition: RasterEdition, year: number) {
	return Math.abs((edition.year ?? 0) - year);
}

function getNearestEdition({ editions }: RasterArea, year: number) {
	return R.firstBy(editions, (edition) => getDistance(edition, year));
}

function getYears(areas: Array<RasterArea>) {
	const yearsByArea = areas.map(
		({ editions }) => new Set(editions.map((edition) => edition.year).filter(R.isDefined)),
	);
	const years = new Set(yearsByArea.flatMap((areaYears) => [...areaYears]));

	return [...years]
		.toSorted((a, b) => a - b)
		.map((year) => ({ isPartial: yearsByArea.some((areaYears) => !areaYears.has(year)), year }));
}

function fillTileUrl(template: string, values: Record<string, number | string>) {
	return template.replaceAll(/\{(\w+)\}/g, (_match, name: string) => String(values[name]));
}

export function getLayersInView(
	definitions: Array<RasterLayerDefinition>,
	view: Bounds,
	chosenYear?: number,
) {
	const layers: Array<RasterLayer> = [];

	for (const definition of definitions) {
		const areas = definition.areas.filter(({ bounds }) => isOverlapping(bounds, view));

		if (areas.length === 0) continue;

		const years = getYears(areas);
		const oldestYear = years[0]?.year;
		const year = oldestYear === undefined ? 0 : (chosenYear ?? oldestYear);
		const centerArea = areas.find((area) => isCenterWithin(view, area));
		const center = centerArea ? getNearestEdition(centerArea, year) : undefined;

		layers.push({
			...R.pick(definition, ['attribution', 'id', 'label', 'maxZoom', 'minZoom', 'tooltip']),
			...(center ? { center } : {}),
			tileUrl: [atlasRasterLayersPath, definition.id, year, '{z}', '{x}', '{y}'].join('/'),
			years,
		});
	}

	return layers;
}

function getTileBounds(zoom: number, column: number, row: number): Bounds {
	const tilesPerSide = 2 ** zoom;

	function toLongitude(edge: number) {
		return (edge / tilesPerSide) * 360 - 180;
	}

	function toLatitude(edge: number) {
		return (Math.atan(Math.sinh(Math.PI * (1 - (2 * edge) / tilesPerSide))) * 180) / Math.PI;
	}

	return [toLongitude(column), toLatitude(row + 1), toLongitude(column + 1), toLatitude(row)];
}

export function findTiles(definitions: Array<RasterLayerDefinition>, pathname: string) {
	const groups = tilePathPattern.exec(pathname)?.groups;
	const definition = definitions.find(({ id }) => id === groups?.layerId);

	if (!groups || !definition) return;

	const [year, zoom, column, row] = [groups.year, groups.zoom, groups.column, groups.row].map(
		Number,
	) as [number, number, number, number];

	if (zoom < definition.minZoom || zoom > definition.maxZoom) return;

	const tileBounds = getTileBounds(zoom, column, row);

	return R.pipe(
		definition.areas,
		R.filter(({ bounds }) => isOverlapping(bounds, tileBounds)),
		R.map((area) => getNearestEdition(area, year)),
		R.filter(R.isDefined),
		R.sortBy((edition) => getDistance(edition, year)),
		R.uniqueBy(({ id }) => id),
		R.map(({ id }): TileRequest => ({
			isBlankKept: definition.keepBlankTiles,
			path: [definition.id, id, zoom, column, row].join('/'),
			url: fillTileUrl(definition.tileUrl, { edition: id, x: column, y: row, z: zoom }),
		})),
	);
}
