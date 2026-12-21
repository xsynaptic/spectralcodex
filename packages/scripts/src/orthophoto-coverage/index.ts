import { getCachePaths } from '@spectralcodex/shared/paths';
import { formatCount, log, withSpinner } from '@xsynaptic/astro-scripts';
import path from 'node:path';

import {
	downloadTiles,
	loadLayerYears,
	loadSheetListPdf,
	saveFile,
} from '#orthophoto-coverage/download.ts';
import { buildLayers } from '#orthophoto-coverage/layers.ts';
import { readSheetList } from '#orthophoto-coverage/sheet-list.ts';
import { runCommand } from '#shared/command.ts';

await runCommand({
	interrupted: 'finished tiles are kept, so the next run resumes',
	name: 'orthophoto-coverage',
	async run({ paths, signal }) {
		const { rasterLayersPath } = getCachePaths(paths.cachePath);
		const sourcePath = path.join(rasterLayersPath, 'orthophoto-coverage-source');
		const outputPath = path.join(rasterLayersPath, 'layers', 'orthophoto.json');

		const years = await loadLayerYears(sourcePath, signal);
		const listedEditions = await readSheetList(await loadSheetListPdf(sourcePath, signal), signal);

		await downloadTiles(years, { signal, sourcePath });

		const layers = await withSpinner(
			'Finding sheets',
			() => buildLayers({ listedEditions, sourcePath, years }),
			([maps]) => `${formatCount(maps?.areas.length ?? 0)} sheets`,
		);

		await saveFile(outputPath, JSON.stringify(layers));
		log.detail(`Output: ${outputPath}`);
	},
	summary: 'Write the dev map layers for the orthophoto maps, from twelve tiles a year',
	title: 'Orthophoto coverage',
});
