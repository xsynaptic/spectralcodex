import type { FeatureCollection, MultiPolygon, Position } from 'geojson';

import simplify from '@turf/simplify';
import truncate from '@turf/truncate';
import { contours } from 'd3-contour';

import type { Grid } from '#data-layers/grid.ts';

const roundingPasses = 2;
const toleranceDegrees = 0.00008;

function roundCorners(ring: Array<Position>) {
	let points = ring.slice(0, -1);

	for (let pass = 0; pass < roundingPasses; pass++) {
		points = points.flatMap(([x = 0, y = 0], index) => {
			const [nextX = 0, nextY = 0] = points[(index + 1) % points.length] ?? [];

			return [
				[0.75 * x + 0.25 * nextX, 0.75 * y + 0.25 * nextY],
				[0.25 * x + 0.75 * nextX, 0.25 * y + 0.75 * nextY],
			];
		});
	}

	return [...points, ...points.slice(0, 1)];
}

export function getContours(
	{ height, north, step, west, width }: Grid,
	values: ArrayLike<number>,
	levels: ReadonlyArray<number>,
): FeatureCollection<MultiPolygon, { level: number }> {
	const getContour = contours().size([width, height]);

	const features = levels.map((level) => {
		const { coordinates } = getContour.contour(values as Array<number>, level);
		const geometry: MultiPolygon = {
			coordinates: coordinates.map((polygon) =>
				polygon.map((ring) =>
					roundCorners(ring).map(([x = 0, y = 0]) => [west + x * step, north - y * step]),
				),
			),
			type: 'MultiPolygon',
		};

		return { geometry, properties: { level }, type: 'Feature' as const };
	});

	return truncate(
		simplify(
			{ features, type: 'FeatureCollection' as const },
			{
				mutate: true,
				tolerance: toleranceDegrees,
			},
		),
		{ mutate: true, precision: 5 },
	);
}
