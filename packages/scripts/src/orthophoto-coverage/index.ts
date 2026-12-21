import { writeFileAtomic } from '@spectralcodex/shared/files';
import { getCachePaths } from '@spectralcodex/shared/paths';
import { formatCount, log } from '@xsynaptic/astro-scripts';
import path from 'node:path';

import { buildLayers } from '#orthophoto-coverage/layers.ts';
import { readSheetList } from '#orthophoto-coverage/sheet-list.ts';
import { createSource } from '#orthophoto-coverage/source.ts';
import { runCommand } from '#shared/command.ts';

await runCommand({
	interrupted: 'finished tiles are kept, so the next run resumes',
	name: 'orthophoto-coverage',
	async run({ paths, signal }) {
		const { orthophotoCoveragePath, rasterLayersPath } = getCachePaths(paths.cachePath);
		const outputPath = path.join(rasterLayersPath, 'orthophoto.json');
		const source = createSource({ signal, sourcePath: orthophotoCoveragePath });

		const listedEditions = await readSheetList(await source.loadSheetListPdf(), signal);
		const layers = buildLayers({ imagery: await source.loadImagery(), listedEditions });

		await writeFileAtomic(outputPath, JSON.stringify(layers));
		log.success(`${formatCount(layers[0]?.areas.length ?? 0)} sheets`);
		log.detail(`Output: ${outputPath}`);
	},
	summary: 'Write the dev map layers for the orthophoto maps, from twelve tiles a year',
	title: 'Orthophoto coverage',
});
