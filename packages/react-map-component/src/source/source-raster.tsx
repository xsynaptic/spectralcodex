import type { ErrorEvent } from 'maplibre-gl';
import type { FC } from 'react';

import { rasterRetryDelayMs } from '@spectralcodex/shared/constants';
import { useEffect } from 'react';
import { Layer, Source, useMap } from 'react-map-gl/maplibre';

import type { RasterLayer } from '#data/data-raster.ts';

import { rasterSlotId } from '#source/source-config.ts';

function useFailedTileRetry(sourceId: string) {
	const { current: map } = useMap();

	useEffect(() => {
		if (!map) return;

		let timer: ReturnType<typeof setTimeout> | undefined;

		const handleError = (event: ErrorEvent) => {
			if (timer !== undefined) return;
			if (!('sourceId' in event) || event.sourceId !== sourceId) return;

			timer = setTimeout(() => {
				timer = undefined;
				if (map.getSource(sourceId)) map.refreshTiles(sourceId);
			}, rasterRetryDelayMs);
		};

		map.on('error', handleError);

		return () => {
			clearTimeout(timer);
			map.off('error', handleError);
		};
	}, [map, sourceId]);
}

// MapLibre draws 256 pixel tiles from one zoom level closer than the map's own
export function getMinMapZoom({ minZoom }: RasterLayer) {
	return minZoom - 1;
}

export const MapSourceRaster: FC<{
	layer: RasterLayer;
	opacity: number;
	topId: string | undefined;
}> = function MapSourceRaster({ layer, opacity, topId }) {
	const tileUrl = topId ? `${layer.tileUrl}?top=${topId}` : layer.tileUrl;

	useFailedTileRetry(tileUrl);

	return (
		<Source
			attribution={layer.attribution}
			id={tileUrl}
			key={tileUrl}
			maxzoom={layer.maxZoom}
			minzoom={layer.minZoom}
			tiles={[tileUrl]}
			tileSize={256}
			type="raster"
		>
			<Layer
				beforeId={rasterSlotId}
				id={tileUrl}
				minzoom={getMinMapZoom(layer)}
				paint={{ 'raster-opacity': opacity }}
				type="raster"
			/>
		</Source>
	);
};
