import type { FC } from 'react';
import type { ControlPosition } from 'react-map-gl/maplibre';

import { useId } from 'react';

import type { MapLayersOptions } from '#lib/types.ts';

import { ControlButton } from '#controls/controls-button.tsx';
import { CustomControlPortal } from '#controls/controls-custom.tsx';
import { useOverlay } from '#controls/controls-overlay.ts';
import { ControlPanel } from '#controls/controls-panel.tsx';
import { DataLayerSection, DataLayerSource, useDataLayerPanel } from '#layers/layers-data.tsx';
import { RasterSection, RasterSource, useRasterPanel } from '#layers/layers-raster.tsx';
import { useMapConfig } from '#lib/config.tsx';
import { MapIconLayers } from '#lib/icons.tsx';

const labels = {
	button: 'Layers',
	buttonOn: 'Layers, showing',
	title: 'Layers',
} as const;

const LayersControlContent: FC<{ layers: MapLayersOptions; position: ControlPosition }> =
	function LayersControlContent({ layers: { dataLayers, rasterUrl }, position }) {
		const panelId = useId();
		const { close, isOpen, open, openerRef, overlayRef } = useOverlay('layers', {
			isClosedFromOutside: false,
		});
		const rasterPanel = useRasterPanel(rasterUrl, isOpen);
		const dataLayerPanel = useDataLayerPanel(dataLayers);
		const { layer: rasterLayer, tileUrl } = rasterPanel;
		const dataLayer = dataLayerPanel.choices.isOn ? dataLayerPanel.layer : undefined;
		const isAnyOn = rasterPanel.choices.isOn || dataLayer !== undefined;

		return (
			<>
				<CustomControlPortal position={position}>
					<ControlButton
						aria-controls={panelId}
						aria-expanded={isOpen}
						className="map-ctrl-layers"
						icon={<MapIconLayers />}
						isIndicatorActive={isAnyOn}
						label={isAnyOn ? labels.buttonOn : labels.button}
						onClick={(event) => {
							if (isOpen) {
								close(event.detail === 0 ? 'keyboard' : 'pointer');
								return;
							}

							open();
						}}
						ref={openerRef}
					/>
				</CustomControlPortal>
				{isOpen ? (
					<ControlPanel id={panelId} openerRef={openerRef} ref={overlayRef} title={labels.title}>
						<RasterSection panel={rasterPanel} />
						<DataLayerSection panel={dataLayerPanel} />
					</ControlPanel>
				) : undefined}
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
