import type { RasterLayer } from '@spectralcodex/react-map-component';
import type { TilePosition } from '@spectralcodex/shared/map-tiles';
import type {
	RasterArea,
	RasterEdition,
	RasterLayerDefinition,
} from '@spectralcodex/shared/schemas';

import { atlasRasterLayersPath } from '@spectralcodex/shared/constants';
import { getTileBounds, getTilePoint, tileSize } from '@spectralcodex/shared/map-tiles';
import * as R from 'remeda';

import type { TilePoint } from '#config/raster-layers/raster-layers-images.ts';
import type { TileRequest } from '#config/raster-layers/raster-layers-store.ts';

type Bounds = RasterArea['bounds'];

const firstLetterCode = 65;

const tilePathPattern =
	/^\/(?<layerId>[a-z\d-]+)\/(?<year>\d+)\/(?<zoom>\d+)\/(?<column>\d+)\/(?<row>\d+)$/;

function isOverlapping(first: Bounds, second: Bounds) {
	return (
		first[0] < second[2] && first[2] > second[0] && first[1] < second[3] && first[3] > second[1]
	);
}

function getDistance(edition: RasterEdition, year: number) {
	return Math.abs(edition.year - year);
}

function getNearestEditions({ editions }: RasterArea, year: number) {
	const nearest = R.firstBy(
		editions,
		(edition) => getDistance(edition, year),
		(edition) => edition.year,
	);

	return editions.filter((edition) => edition.year === nearest?.year);
}

function getYearLabel(editions: Array<RasterEdition>, year: number) {
	const labels = editions
		.filter((edition) => edition.year === year)
		.map((edition) => edition.yearLabel);

	return labels.find((label) => label !== String(year)) ?? String(year);
}

function getOverlappingEditions(areas: Array<RasterArea>, year: number) {
	return R.pipe(
		areas,
		R.map(({ editions }) => editions.filter((edition) => edition.year === year)),
		R.filter((editions) => editions.length > 1),
		R.flat(),
		R.uniqueBy(({ id }) => id),
		R.sortBy(({ id }) => id),
	);
}

function getTooltip(editions: Array<RasterEdition>) {
	return R.uniqueBy(editions, ({ id }) => id)
		.map(({ id, note }) => `${note} [${id}]`)
		.join('\n');
}

function getYears(areas: Array<RasterArea>): RasterLayer['years'] {
	const editions = areas.flatMap((area) => area.editions);
	const years = R.unique(editions.map(({ year }) => year)).toSorted((a, b) => a - b);

	return years.flatMap((year) => {
		const label = getYearLabel(editions, year);
		const overlapping = getOverlappingEditions(areas, year);

		if (overlapping.length === 0) {
			const tooltip = getTooltip(editions.filter((edition) => edition.year === year));

			return [{ label, tooltip, year }];
		}

		return overlapping.map((edition, index) => ({
			id: edition.id,
			label: `${label} ${String.fromCodePoint(firstLetterCode + index)}`,
			tooltip: getTooltip([edition]),
			year,
		}));
	});
}

function fillTileUrl(template: string, values: Record<string, number | string>) {
	return template.replaceAll(/\{(\w+)\}/g, (_match, name: string) => String(values[name]));
}

export function getLayersInView(definitions: Array<RasterLayerDefinition>, view: Bounds) {
	const layers: Array<RasterLayer> = [];

	for (const definition of definitions) {
		const areas = definition.areas.filter(({ bounds }) => isOverlapping(bounds, view));

		if (areas.length === 0) continue;

		layers.push({
			...R.pick(definition, ['attribution', 'id', 'label', 'maxZoom', 'minZoom', 'tooltip']),
			tileUrl: [atlasRasterLayersPath, definition.id, '{year}', '{z}', '{x}', '{y}'].join('/'),
			years: getYears(areas),
		});
	}

	return layers;
}

function getTileAddress(
	definition: RasterLayerDefinition,
	{ id, tileSet }: RasterEdition,
	{ column, row, zoom }: TilePosition,
) {
	return {
		path: [definition.id, id, zoom, column, row].join('/'),
		url: tileSet && fillTileUrl(definition.tileUrl, { tileSet, x: column, y: row, z: zoom }),
	};
}

function getWiderTiles(
	definition: RasterLayerDefinition,
	edition: RasterEdition,
	{ column, row, zoom }: TilePosition,
) {
	const widerTiles: TileRequest['widerTiles'] = [];

	if (!definition.fillsFromWiderZoom) return widerTiles;

	for (let widerZoom = zoom - 1; widerZoom >= definition.minZoom; widerZoom--) {
		const tilesPerSide = 2 ** (zoom - widerZoom);
		const size = tileSize / tilesPerSide;
		const position = {
			column: Math.floor(column / tilesPerSide),
			row: Math.floor(row / tilesPerSide),
			zoom: widerZoom,
		};

		widerTiles.push({
			...getTileAddress(definition, edition, position),
			region: {
				height: size,
				left: (column % tilesPerSide) * size,
				top: (row % tilesPerSide) * size,
				width: size,
			},
		});
	}

	return widerTiles;
}

function getOutline(
	{ editionOutlines }: RasterLayerDefinition,
	{ id }: RasterEdition,
	{ column, row, zoom }: TilePosition,
) {
	return editionOutlines?.[id]?.map(([longitude, latitude]): TilePoint => {
		const point = getTilePoint({ latitude, longitude }, zoom);

		return { x: (point.x - column) * tileSize, y: (point.y - row) * tileSize };
	});
}

function isOutlineInTile(outline: Array<TilePoint> | undefined) {
	if (!outline) return true;

	return [outline.map(({ x }) => x), outline.map(({ y }) => y)].every(
		(values) => Math.min(...values) < tileSize && Math.max(...values) > 0,
	);
}

function getTileRequests(
	definition: RasterLayerDefinition,
	{ position, topId, year }: { position: TilePosition; topId: string; year: number },
) {
	const tileBounds = getTileBounds(position);

	return R.pipe(
		definition.areas,
		R.filter(({ bounds }) => isOverlapping(bounds, tileBounds)),
		R.flatMap((area) => getNearestEditions(area, year)),
		R.sortBy(
			({ id }) => id !== topId,
			(edition) => getDistance(edition, year),
			({ id }) => id,
		),
		R.uniqueBy(({ id }) => id),
		R.map((edition): TileRequest => ({
			...getTileAddress(definition, edition, position),
			edition,
			outline: getOutline(definition, edition, position),
			widerTiles: getWiderTiles(definition, edition, position),
		})),
		R.filter(({ outline }) => isOutlineInTile(outline)),
	);
}

export function findTiles(definitions: Array<RasterLayerDefinition>, pathname: string, topId = '') {
	const groups = tilePathPattern.exec(pathname)?.groups;
	const definition = definitions.find(({ id }) => id === groups?.layerId);

	if (!groups || !definition) return;

	const [year, zoom, column, row] = [groups.year, groups.zoom, groups.column, groups.row].map(
		Number,
	) as [number, number, number, number];

	if (zoom < definition.minZoom || zoom > definition.maxZoom) return;

	return getTileRequests(definition, { position: { column, row, zoom }, topId, year });
}
