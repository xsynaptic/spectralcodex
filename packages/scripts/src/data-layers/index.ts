import type { DataLayerId } from '@spectralcodex/shared/data-layers';

import { dataLayers, getDataLayerFileName } from '@spectralcodex/shared/data-layers';
import { writeFileAtomic } from '@spectralcodex/shared/files';
import { getCachePaths } from '@spectralcodex/shared/paths';
import { log } from '@xsynaptic/astro-scripts';
import path from 'node:path';

import { loadTownships } from '#data-layers/census-source.ts';
import { spreadCensus } from '#data-layers/census.ts';
import { getContours } from '#data-layers/contours.ts';
import { createGhslSource } from '#data-layers/ghsl-source.ts';
import { getCellAreas } from '#data-layers/grid.ts';
import { runCommand } from '#shared/command.ts';

const squareMetersPerKm2 = 1_000_000;

await runCommand({
	name: 'data-layers',
	async run({ paths, signal }) {
		const { dataLayersPath } = getCachePaths(paths.cachePath);
		const options = { signal, sourcePath: path.join(dataLayersPath, 'source') };
		const ghslSource = createGhslSource(options);

		const townships = await loadTownships(options);
		const { grid, values: buildings } = await ghslSource.loadGrid('BUILT_S');
		const { values: nonResidential } = await ghslSource.loadGrid('BUILT_S_NRES');
		const { values: people } = await ghslSource.loadGrid('POP');

		const cellAreas = getCellAreas(grid);

		function mapCells(getValue: (cell: number, areaKm2: number) => number) {
			return Float64Array.from({ length: grid.width * grid.height }, (_value, cell) =>
				getValue(cell, cellAreas[Math.floor(cell / grid.width)] ?? 1),
			);
		}

		const housing = mapCells((cell) =>
			Math.max(0, (buildings[cell] ?? 0) - (nonResidential[cell] ?? 0)),
		);
		const census = spreadCensus(grid, townships, housing);

		const values: Record<DataLayerId, Float64Array> = {
			'buildings-1975': mapCells(
				(cell, area) => ((buildings[cell] ?? 0) / (area * squareMetersPerKm2)) * 100,
			),
			'population-1966': census.densities,
			'population-1975': mapCells((cell, area) => (people[cell] ?? 0) / area),
		};

		log.warn(`No 1966 population for ${census.skipped.join(', ')}`);

		for (const { id, levels } of dataLayers) {
			const output = JSON.stringify(getContours(grid, values[id], levels));

			await writeFileAtomic(path.join(dataLayersPath, getDataLayerFileName(id)), output);
			log.success(`${id}: ${(output.length / 1_000_000).toFixed(1)} MB`);
		}
	},
	summary: 'Write the dev map layers for buildings and population, from GHSL and the 1966 census',
	title: 'Data layers',
});
