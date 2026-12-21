import type { ExpressionSpecification } from 'maplibre-gl';
import type { FC } from 'react';
import type { MapRef } from 'react-map-gl/maplibre';

import { useCallback, useSyncExternalStore } from 'react';
import { Layer, Source, useMap } from 'react-map-gl/maplibre';

import type { MapDataLayer } from '#lib/types.ts';

import { getCanvasPalette } from '#lib/canvas-palette.ts';
import { useIsDarkMode } from '#lib/dark-mode.ts';
import { basemapSourceId } from '#lib/protomaps.ts';
import { dataLayerSlotId } from '#source/source-config.ts';

const densestOpacity = 0.8;

export function getLevelOpacities({ levels }: MapDataLayer, opacity: number) {
	return levels.map((_level, index) => ((index + 1) / levels.length) * densestOpacity * opacity);
}

// The shapes are nested, so each one only needs to add the shade that the shapes beneath it are missing
function getFillOpacity(layer: MapDataLayer, opacity: number): ExpressionSpecification {
	const opacities = getLevelOpacities(layer, opacity);
	const stops = layer.levels.flatMap((level, index) => {
		const beneath = opacities[index - 1] ?? 0;

		return [level, 1 - (1 - (opacities[index] ?? 0)) / (1 - beneath)];
	});

	return ['step', ['get', 'level'], 0, ...stops];
}

function getFirstBasemapLabelId(map: MapRef | undefined) {
	return map?.getLayersOrder().find((id) => {
		const layer = map.getLayer(id);

		return layer?.type === 'symbol' && layer.source === basemapSourceId;
	});
}

function useFirstBasemapLabelId() {
	const { current: map } = useMap();

	const subscribe = useCallback(
		(callback: () => void) => {
			map?.on('styledata', callback);

			return () => {
				map?.off('styledata', callback);
			};
		},
		[map],
	);

	return useSyncExternalStore(subscribe, () => getFirstBasemapLabelId(map));
}

export const MapSourceDataLayer: FC<{
	isAboveBasemapLabels: boolean;
	layer: MapDataLayer;
	opacity: number;
}> = function MapSourceDataLayer({ isAboveBasemapLabels, layer, opacity }) {
	const firstLabelId = useFirstBasemapLabelId();
	const palette = getCanvasPalette(useIsDarkMode());
	const labelId = isAboveBasemapLabels ? undefined : firstLabelId;

	return (
		<Source
			attribution={layer.attribution}
			data={layer.url}
			id={layer.id}
			key={layer.id}
			type="geojson"
		>
			<Layer
				beforeId={labelId ?? dataLayerSlotId}
				id={layer.id}
				paint={{ 'fill-color': palette.dataLayer, 'fill-opacity': getFillOpacity(layer, opacity) }}
				type="fill"
			/>
		</Source>
	);
};
