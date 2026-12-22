import type { ErrorEvent } from 'maplibre-gl';
import type { FC } from 'react';
import type { MapRef } from 'react-map-gl/maplibre';

import { rasterRetryDelayMs } from '@spectralcodex/shared/constants';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Layer, Source, useMap } from 'react-map-gl/maplibre';

import type { RasterLayer } from '#layers/layers-raster-query.ts';
import type { RasterChoices } from '#layers/layers-saved.ts';

import { ControlTile } from '#controls/controls-tile.tsx';
import { getMinMapZoom, getRasterView } from '#layers/layers-raster-factory.ts';
import { useRasterLayers } from '#layers/layers-raster-query.ts';
import { readSavedRasterLayer, writeSavedRasterLayer } from '#layers/layers-saved.ts';
import { LayersSection } from '#layers/layers-section.tsx';
import { useMapConfig } from '#lib/config.tsx';
import { usePageHide } from '#lib/page-hide.ts';
import { rasterSlotId } from '#source/source-config.ts';

const labels = {
	section: 'Imagery',
	years: 'Year',
} as const;

function readView(map: MapRef | undefined) {
	if (!map) return { bounds: '', zoom: 0 };

	return { bounds: map.getBounds().toArray().flat().join(','), zoom: map.getZoom() };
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
	const { bounds, zoom } = useSettledView();
	const layers = useRasterLayers(url, { bounds, isEnabled: isOpen || choices.isOn });

	usePageHide(() => {
		writeSavedRasterLayer(mapId, choices);
	});

	return {
		choices,
		layers: layers.data ?? [],
		updateChoices: (changes: Partial<RasterChoices>) => {
			setChoices((current) => ({ ...current, ...changes }));
		},
		...getRasterView({ choices, layers, zoom }),
	};
}

type RasterPanelState = ReturnType<typeof useRasterPanel>;

const RasterLayerTiles: FC<{ panel: RasterPanelState }> = function RasterLayerTiles({
	panel: { choices, layer, layers, updateChoices },
}) {
	return (
		<div aria-label={labels.section} className="map-control-tiles" role="group">
			{layers.map(({ id, label, tooltip, years }) => (
				<ControlTile
					isHeld={!choices.isOn && id === layer?.id}
					isPressed={choices.isOn && id === layer?.id}
					key={id}
					label={label}
					onPress={() => {
						updateChoices({ isOn: true, layerId: id, year: choices.year ?? years[0]?.year });
					}}
					tooltip={tooltip}
				/>
			))}
		</div>
	);
};

function useShownYearInView(shownKey: string) {
	const ref = useRef<HTMLDivElement>(null);

	useLayoutEffect(() => {
		const list = ref.current;
		const tile = list?.querySelector<HTMLElement>('[aria-pressed="true"], [data-held]');

		if (!list || !tile) return;

		const top = tile.offsetTop - list.offsetTop;
		const isInView =
			top >= list.scrollTop && top + tile.offsetHeight <= list.scrollTop + list.clientHeight;

		if (!isInView) list.scrollTop = top + tile.offsetHeight - list.clientHeight;
	}, [shownKey]);

	return ref;
}

const RasterYearTiles: FC<{ layer: RasterLayer; panel: RasterPanelState }> =
	function RasterYearTiles({ layer, panel: { choices, shownYear, updateChoices } }) {
		const keys = layer.years.map(({ id, year }) => id ?? String(year));
		const ref = useShownYearInView([shownYear?.id ?? shownYear?.year, ...keys].join(' '));

		return (
			<div aria-label={labels.years} className="map-layers-years" ref={ref} role="group">
				{layer.years.map((entry) => {
					const { id, label, year } = entry;

					return (
						<ControlTile
							isHeld={!choices.isOn && entry === shownYear}
							isPressed={choices.isOn && entry === shownYear}
							key={id ?? year}
							label={label}
							onPress={() => {
								updateChoices({
									isOn: true,
									layerId: layer.id,
									topId: id,
									year,
								});
							}}
						/>
					);
				})}
			</div>
		);
	};

export const RasterSection: FC<{ panel: RasterPanelState }> = function RasterSection({ panel }) {
	const { choices, layer, notice, shownYear, updateChoices } = panel;

	return (
		<LayersSection
			isOn={choices.isOn}
			label={labels.section}
			onOpacityChange={(opacity) => {
				updateChoices({ opacity });
			}}
			onToggle={() => {
				updateChoices({
					isOn: !choices.isOn,
					layerId: choices.layerId ?? layer?.id,
					year: choices.year ?? shownYear?.year,
				});
			}}
			opacity={choices.opacity}
		>
			<RasterLayerTiles panel={panel} />
			{layer && !notice ? (
				<RasterYearTiles layer={layer} panel={panel} />
			) : (
				<p className="map-layers-notice" role="status">
					{notice}
				</p>
			)}
		</LayersSection>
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
