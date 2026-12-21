import type { ErrorEvent } from 'maplibre-gl';
import type { FC } from 'react';

import { useEffect, useEffectEvent, useState } from 'react';
import { Layer, Source, useMap } from 'react-map-gl/maplibre';

import type { RasterLayer } from '#data/data-raster.ts';

import { MapSlotIdEnum } from '#source/source-config.ts';

const retryDelayMs = 30_000;

export function useHasFailedTiles(sourceId: string) {
	const { current: map } = useMap();
	const [failedSourceId, setFailedSourceId] = useState<string>();
	const isFailed = failedSourceId === sourceId;

	const handleError = useEffectEvent((event: ErrorEvent) => {
		if ('sourceId' in event && event.sourceId === sourceId) setFailedSourceId(sourceId);
	});

	useEffect(() => {
		if (!map) return;

		map.on('error', handleError);

		return () => {
			map.off('error', handleError);
		};
	}, [map]);

	useEffect(() => {
		if (!map || !isFailed) return;

		const timer = setTimeout(() => {
			setFailedSourceId(undefined);
			if (map.getSource(sourceId)) map.refreshTiles(sourceId);
		}, retryDelayMs);

		return () => {
			clearTimeout(timer);
		};
	}, [isFailed, map, sourceId]);

	return isFailed;
}

// MapLibre draws 256 pixel tiles from one zoom level closer than the map's own
export function getMinMapZoom({ minZoom }: RasterLayer) {
	return minZoom - 1;
}

// A raster source can't change its zoom range or attribution once added, so callers pass `sourceId` as the key too
export const MapSourceRaster: FC<{
	layer: RasterLayer;
	opacity: number;
	sourceId: string;
	tileUrl: string;
}> = function MapSourceRaster({ layer, opacity, sourceId, tileUrl }) {
	return (
		<Source
			attribution={layer.attribution}
			id={sourceId}
			maxzoom={layer.maxZoom}
			minzoom={layer.minZoom}
			tiles={[tileUrl]}
			tileSize={256}
			type="raster"
		>
			<Layer
				beforeId={MapSlotIdEnum.Raster}
				id={sourceId}
				minzoom={getMinMapZoom(layer)}
				paint={{ 'raster-opacity': opacity }}
				type="raster"
			/>
		</Source>
	);
};
