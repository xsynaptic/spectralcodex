import type { ErrorEvent } from 'maplibre-gl';
import type { FC } from 'react';
import type { MapRef } from 'react-map-gl/maplibre';

import { rasterRetryDelayMs } from '@spectralcodex/shared/constants';
import { useEffect, useState } from 'react';
import { Layer, Source, useMap } from 'react-map-gl/maplibre';

import type { RasterLayer } from '#layers/layers-raster-query.ts';
import type { RasterChoices } from '#layers/layers-saved.ts';

import { LayerChoice, LayerOpacity } from '#layers/layers-choice.tsx';
import { getMinMapZoom, getRasterCenterUrl, getRasterView } from '#layers/layers-raster-factory.ts';
import { useRasterCenter, useRasterLayers } from '#layers/layers-raster-query.ts';
import { readSavedRasterLayer, writeSavedRasterLayer } from '#layers/layers-saved.ts';
import { useMapConfig } from '#lib/config.tsx';
import { MapIconClose } from '#lib/icons.tsx';
import { usePageHide } from '#lib/page-hide.ts';
import { rasterSlotId } from '#source/source-config.ts';

const labels = {
	layers: 'Old maps and aerial photos',
	off: 'Off',
	partial: 'Covers part of this view',
	photos: 'Photo',
	years: 'Year',
} as const;

function readView(map: MapRef | undefined) {
	if (!map) return { bounds: '', position: '', zoom: 0 };

	const zoom = map.getZoom();
	const { lat, lng } = map.getCenter();
	const position = new URLSearchParams({
		latitude: String(lat),
		longitude: String(lng),
		zoom: String(zoom),
	});

	return {
		bounds: map.getBounds().toArray().flat().join(','),
		position: position.toString(),
		zoom,
	};
}

function useSettledView() {
	const { current: map } = useMap();
	const [view, setView] = useState(() => readView(map));

	useEffect(() => {
		if (!map) return;

		function handleMoveEnd() {
			setView(readView(map));
		}

		map.on('moveend', handleMoveEnd);

		return () => {
			map.off('moveend', handleMoveEnd);
		};
	}, [map]);

	return view;
}

export function useRasterPanel(url: string, isOpen: boolean) {
	const { mapId } = useMapConfig();
	const [choices, setChoices] = useState(() => readSavedRasterLayer(mapId));
	const { bounds, position, zoom } = useSettledView();
	const layers = useRasterLayers(url, { bounds, isEnabled: isOpen || choices.isOn });
	const situation = { choices, layers, zoom };
	const photos = useRasterCenter(isOpen ? getRasterCenterUrl(situation) : undefined, position);

	usePageHide(() => {
		writeSavedRasterLayer(mapId, choices);
	});

	return {
		choices,
		layers: layers.data ?? [],
		photos: photos.data ?? [],
		updateChoices: (changes: Partial<RasterChoices>) => {
			setChoices((current) => ({ ...current, ...changes }));
		},
		...getRasterView({ ...situation, photos }),
	};
}

type RasterPanelState = ReturnType<typeof useRasterPanel>;

const RasterLayerChoices: FC<{ panel: RasterPanelState }> = function RasterLayerChoices({
	panel: { choices, layers, shown, updateChoices },
}) {
	return (
		<div aria-label={labels.layers} className="map-layer-choices" role="group">
			{layers.map(({ id, label, tooltip, years }) => (
				<LayerChoice
					isSelected={id === shown?.layer.id}
					key={id}
					label={label}
					onChoose={() => {
						updateChoices({ isOn: true, layerId: id, year: choices.year ?? years[0]?.year });
					}}
					tooltip={tooltip}
				/>
			))}
			<LayerChoice
				icon={<MapIconClose />}
				isSelected={!shown}
				label={labels.off}
				onChoose={() => {
					updateChoices({ isOn: false });
				}}
			/>
		</div>
	);
};

const RasterYearChoices: FC<{ panel: RasterPanelState }> = function RasterYearChoices({
	panel: { shown, updateChoices },
}) {
	return (
		<div aria-label={labels.years} className="map-layer-choices" role="group">
			{shown?.layer.years.map(({ isPartial, label, year }) => (
				<LayerChoice
					isPartial={isPartial}
					isSelected={year === shown.year}
					key={year}
					label={label}
					onChoose={() => {
						updateChoices({ year });
					}}
					tooltip={isPartial ? labels.partial : undefined}
				/>
			))}
		</div>
	);
};

const RasterPhotoChoices: FC<{ panel: RasterPanelState }> = function RasterPhotoChoices({
	panel: { photos, shown, updateChoices },
}) {
	return (
		<div aria-label={labels.photos} className="map-layer-choices" role="group">
			{photos.map(({ id, note }) => (
				<LayerChoice
					isSelected={id === shown?.topPhoto?.id}
					key={id}
					label={note}
					onChoose={() => {
						updateChoices({ topId: id });
					}}
					tooltip={id}
				/>
			))}
		</div>
	);
};

export const RasterSection: FC<{ panel: RasterPanelState }> = function RasterSection({ panel }) {
	const { choices, layers, notice, photos, shown, updateChoices } = panel;

	return (
		<>
			{layers.length > 0 ? <RasterLayerChoices panel={panel} /> : undefined}
			{shown?.isInRange ? <RasterYearChoices panel={panel} /> : undefined}
			<p className="map-layer-notice" role="status">
				{notice}
			</p>
			{photos.length > 1 ? <RasterPhotoChoices panel={panel} /> : undefined}
			{shown?.isInRange ? (
				<LayerOpacity
					onChange={(opacity) => {
						updateChoices({ opacity });
					}}
					opacity={choices.opacity}
				/>
			) : undefined}
		</>
	);
};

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

export const RasterSource: FC<{ layer: RasterLayer; opacity: number; tileUrl: string }> =
	function RasterSource({ layer, opacity, tileUrl }) {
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
