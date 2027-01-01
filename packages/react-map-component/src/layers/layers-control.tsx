import type { FC } from 'react';
import type { ControlPosition } from 'react-map-gl/maplibre';

import type { MapLayersOptions } from '#lib/types.ts';

import { PanelControl } from '#controls/controls-panel.tsx';
import { DataLayerSection, DataLayerSource, useDataLayerPanel } from '#layers/layers-data.tsx';
import { PointsSection, usePointsPanel } from '#layers/layers-points.tsx';
import { RasterSection, RasterSource, useRasterPanel } from '#layers/layers-raster.tsx';
import { useMapConfig } from '#lib/config.tsx';
import { MapIconLayers } from '#lib/icons.tsx';
import { isOverlayOpen } from '#store/store-factory.ts';
import { useMapStore } from '#store/store.tsx';

const labels = {
	button: 'Layers',
	buttonOn: 'Layers, showing',
	title: 'Layers',
} as const;

const LayersControlContent: FC<{ layers: MapLayersOptions; position: ControlPosition }> =
	function LayersControlContent({ layers: { dataLayers, rasterUrl }, position }) {
		const isOpen = useMapStore((state) => isOverlayOpen(state, 'layers'));
		const rasterPanel = useRasterPanel(rasterUrl, isOpen);
		const dataLayerPanel = useDataLayerPanel(dataLayers);
		const pointsPanel = usePointsPanel();
		const { layer: rasterLayer, tileUrl } = rasterPanel;
		const dataLayer = dataLayerPanel.choices.isOn ? dataLayerPanel.layer : undefined;
		const isAnyOn = rasterPanel.choices.isOn || dataLayer !== undefined;

		return (
			<>
				<PanelControl
					className="map-ctrl-layers"
					icon={<MapIconLayers />}
					isActive={isAnyOn || !pointsPanel.isOn}
					isClosedFromOutside={false}
					label={isAnyOn ? labels.buttonOn : labels.button}
					overlay="layers"
					position={position}
					title={labels.title}
				>
					<RasterSection panel={rasterPanel} />
					<DataLayerSection panel={dataLayerPanel} />
					<PointsSection panel={pointsPanel} />
				</PanelControl>
				{dataLayer ? (
					<DataLayerSource
						isAboveBasemapLabels={tileUrl !== undefined}
						layer={dataLayer}
						opacity={dataLayerPanel.choices.opacity}
					/>
				) : undefined}
				{rasterLayer && tileUrl ? (
					<RasterSource
						layer={rasterLayer}
						opacity={rasterPanel.choices.opacity}
						tileUrl={tileUrl}
					/>
				) : undefined}
			</>
		);
	};

export const LayersControl: FC<{ position: ControlPosition }> = function LayersControl({
	position,
}) {
	const { layers } = useMapConfig();

	return layers ? <LayersControlContent layers={layers} position={position} /> : undefined;
};
