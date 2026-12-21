import type { Position } from 'geojson';

import fs from 'node:fs/promises';

import type { Township } from '#data-layers/census.ts';
import type { DownloadOptions } from '#shared/downloads.ts';

import { createDownloads } from '#shared/downloads.ts';

const censusUrl = 'https://wenlab501.github.io/censusmap/zh/topojson/1966.topojson';

type ArcRings = Array<Array<number>>;

type CensusShape =
	{ arcs: ArcRings; type: 'Polygon' } | { arcs: Array<ArcRings>; type: 'MultiPolygon' };

interface CensusTopology {
	arcs: Array<Array<[number, number]>>;
	objects: Record<
		string,
		{ geometries: Array<CensusShape & { properties: { pop_den: number; town: string } }> }
	>;
	transform: { scale: [number, number]; translate: [number, number] };
}

function createRingReader({ arcs, transform }: CensusTopology) {
	const [scaleX, scaleY] = transform.scale;
	const [west, south] = transform.translate;

	const borders = arcs.map((arc) => {
		let x = 0;
		let y = 0;

		return arc.map(([stepX, stepY]): Position => {
			x += stepX;
			y += stepY;

			return [west + x * scaleX, south + y * scaleY];
		});
	});

	return function readRing(indexes: Array<number>) {
		return indexes.flatMap((index) => {
			const border = index < 0 ? borders[~index]?.toReversed() : borders[index];

			return border?.slice(1) ?? [];
		});
	};
}

function readTownships(topology: CensusTopology): Array<Township> {
	const readRing = createRingReader(topology);
	const shapes = Object.values(topology.objects).flatMap(({ geometries }) => geometries);

	return shapes.map((shape) => {
		const polygons = shape.type === 'Polygon' ? [shape.arcs] : shape.arcs;

		return {
			density: shape.properties.pop_den,
			name: shape.properties.town,
			rings: polygons.flat().map((ring) => readRing(ring)),
		};
	});
}

export async function loadTownships(options: DownloadOptions) {
	const filePath = await createDownloads(options).loadFile('census-1966.topojson', censusUrl);

	return readTownships(JSON.parse(await fs.readFile(filePath, 'utf8')) as CensusTopology);
}
