import { writeFileAtomic } from '@spectralcodex/shared/files';
import { getCachePaths } from '@spectralcodex/shared/paths';
import { formatCount, log } from '@xsynaptic/astro-scripts';
import path from 'node:path';

import { businessMapScans } from '#raster-layers/business-map-scans.ts';
import { businessMaps as tiledBusinessMaps } from '#raster-layers/business-maps.ts';
import { requireUniqueIds } from '#raster-layers/edition-ids.ts';
import { applyEditionOutlines, editionOutlines } from '#raster-layers/edition-outlines.ts';
import { buildLayers, businessMapsLayerId } from '#raster-layers/layers.ts';
import { createNlscSource } from '#raster-layers/nlsc-source.ts';
import { createPhotoSource } from '#raster-layers/photo-source.ts';
import { placeScans } from '#raster-layers/scan-tiles.ts';
import { readSheetList } from '#raster-layers/sheet-list.ts';
import { runCommand } from '#shared/command.ts';

await runCommand({
	interrupted: 'downloads are kept, and no town is left with missing tiles',
	name: 'raster-layers',
	async run({ paths, signal }) {
		requireUniqueIds([...tiledBusinessMaps, ...businessMapScans]);

		const { rasterLayersPath, rasterSourcePath, rasterTilesPath } = getCachePaths(paths.cachePath);
		const outputPath = path.join(rasterLayersPath, 'layers.json');
		const nlscSource = createNlscSource({ signal, sourcePath: rasterSourcePath });
		const photoSource = createPhotoSource({ signal, sourcePath: rasterSourcePath });

		const listedEditions = await readSheetList(await nlscSource.loadSheetListPdf(), signal);
		const imagery = await nlscSource.loadImagery();
		const scannedMaps = await placeScans(businessMapScans, {
			layerPath: path.join(rasterTilesPath, businessMapsLayerId),
			scansPath: path.join(rasterSourcePath, 'business-maps'),
			signal,
		});
		const businessMaps = [...(await photoSource.loadBusinessMaps()), ...scannedMaps];
		const maps = await photoSource.loadMaps();
		const photos = await photoSource.loadPhotos();

		for (const { cells, note } of [...businessMaps, ...maps, ...photos]) {
			if (cells.length === 0) log.warn(`No tiles found for ${note}`);
		}

		const layers = buildLayers({ businessMaps, imagery, listedEditions, maps, photos }).map(
			(layer) => applyEditionOutlines(layer, editionOutlines),
		);

		await writeFileAtomic(outputPath, JSON.stringify(layers));

		for (const { areas, label } of layers)
			log.success(`${label}: ${formatCount(areas.length)} areas`);

		log.detail(`Output: ${outputPath}`);
	},
	summary: 'Write the dev map layers for old maps and aerial photos, from a few tiles of each',
	title: 'Raster layers',
});
