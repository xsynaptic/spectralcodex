import type { RasterLayerDefinition } from '@spectralcodex/shared/schemas';

import { bboxClip } from '@turf/bbox-clip';
import { polygon } from '@turf/helpers';
import { UserError } from '@xsynaptic/astro-scripts';
import * as R from 'remeda';

type Corner = [latitude: number, longitude: number];

export type EditionOutlines = Record<string, Record<string, Array<Corner>>>;

export const editionOutlines: EditionOutlines = {
	'sinica-business-maps': {
		'tainan-1936': [
			[23.00576, 120.18807],
			[23.00565, 120.20468],
			[23.00545, 120.22738],
			[22.97772, 120.22682],
			[22.97799, 120.21326],
			[22.97803, 120.20039],
			[22.97783, 120.18807],
		],
		'taipei-1928': [
			[25.07229, 121.49746],
			[25.06768, 121.52808],
			[25.02358, 121.52439],
			[25.02824, 121.49387],
		],
	},
};

function getRing(corners: Array<Corner>) {
	return corners.map(([latitude, longitude]): [number, number] => [longitude, latitude]);
}

export function applyEditionOutlines(
	layer: RasterLayerDefinition,
	outlinesByLayer: EditionOutlines,
): RasterLayerDefinition {
	const cornersByEdition = outlinesByLayer[layer.id];

	if (!cornersByEdition) return layer;

	const editionIds = new Set(layer.areas.flatMap(({ editions }) => editions.map(({ id }) => id)));
	const unknownId = Object.keys(cornersByEdition).find((id) => !editionIds.has(id));

	if (unknownId) throw new UserError(`No edition "${unknownId}" in ${layer.id} to outline`);

	const rings = R.mapValues(cornersByEdition, getRing);
	const shapes = R.mapValues(rings, (ring) => polygon([[...ring, ...ring.slice(0, 1)]]));

	const areas = layer.areas.map(({ bounds, editions }) => ({
		bounds,
		editions: editions.filter(({ id }) => {
			const shape = shapes[id];

			return !shape || bboxClip(shape, bounds).geometry.coordinates.length > 0;
		}),
	}));

	return {
		...layer,
		areas: areas.filter(({ editions }) => editions.length > 0),
		editionOutlines: rings,
	};
}
