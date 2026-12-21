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

import '../../styles/layers.css';

const labels = {
	button: 'Map layers',
	buttonOn: 'Map layers, showing',
} as const;

const LayersIcon: FC = function LayersIcon() {
	return (
		<path
			d="M4 5h16v14H4zM4 16l4.5-5l3.5 4l2.5-2.5L20 17M15.5 9h.01"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="2"
		/>
	);
};

const LayersControlContent: FC<{ layers: MapLayersOptions; position: ControlPosition }> =
	function LayersControlContent({ layers: { dataLayers, rasterUrl }, position }) {
		const panelId = useId();
		const { close, isOpen, open, openerRef, overlayRef } = useOverlay('layers', {
			isClosedFromOutside: false,
		});
		const rasterPanel = useRasterPanel(rasterUrl, isOpen);
		const dataLayerPanel = useDataLayerPanel(dataLayers);
		const raster = rasterPanel.shown;
		const dataLayer = dataLayerPanel.layer;
		const isAnyOn = rasterPanel.choices.isOn || dataLayer !== undefined;

		return (
			<>
				<CustomControlPortal position={position}>
					<ControlButton
						aria-controls={panelId}
						aria-expanded={isOpen}
						className="map-ctrl-layers"
						icon={<LayersIcon />}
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
					<ControlPanel
						className="map-layers-panel"
						id={panelId}
						openerRef={openerRef}
						ref={overlayRef}
					>
						<RasterSection panel={rasterPanel} />
						<DataLayerSection panel={dataLayerPanel} />
					</ControlPanel>
				) : undefined}
				{dataLayer ? (
					<DataLayerSource
						isAboveBasemapLabels={raster !== undefined}
						layer={dataLayer}
						opacity={dataLayerPanel.opacity}
					/>
				) : undefined}
				{raster ? (
					<RasterSource
						layer={raster.layer}
						opacity={rasterPanel.choices.opacity}
						tileUrl={raster.tileUrl}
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
