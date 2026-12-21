import type { FC, RefObject } from 'react';
import type { ControlPosition } from 'react-map-gl/maplibre';

import { useId } from 'react';

import type { DataLayerPanelState } from '#controls/controls-data-layer.tsx';
import type { RasterPanelState } from '#controls/controls-raster.tsx';

import { ControlButton } from '#controls/controls-button.tsx';
import { CustomControlPortal } from '#controls/controls-custom.tsx';
import { DataLayerSection, useDataLayerPanel } from '#controls/controls-data-layer.tsx';
import { useOverlay } from '#controls/controls-overlay.ts';
import { ControlPanel } from '#controls/controls-panel.tsx';
import { RasterSection, useRasterPanel } from '#controls/controls-raster.tsx';
import { useMapConfig } from '#lib/config.tsx';
import { MapSourceDataLayer } from '#source/source-data-layer.tsx';
import { MapSourceRaster } from '#source/source-raster.tsx';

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

const LayersPanel: FC<{
	dataLayerPanel: DataLayerPanelState;
	id: string;
	openerRef: RefObject<HTMLButtonElement | null>;
	rasterPanel: RasterPanelState;
	ref: RefObject<HTMLDivElement | null>;
}> = function LayersPanel({ dataLayerPanel, id, openerRef, rasterPanel, ref }) {
	return (
		<ControlPanel className="map-layers-panel" id={id} openerRef={openerRef} ref={ref}>
			<RasterSection panel={rasterPanel} />
			<DataLayerSection panel={dataLayerPanel} />
		</ControlPanel>
	);
};

const LayersControlContent: FC<{ position: ControlPosition; rasterLayersUrl: string }> =
	function LayersControlContent({ position, rasterLayersUrl }) {
		const panelId = useId();
		const { close, isOpen, open, openerRef, overlayRef } = useOverlay('layers', {
			isClosedFromOutside: false,
		});
		const rasterPanel = useRasterPanel(rasterLayersUrl, isOpen);
		const dataLayerPanel = useDataLayerPanel();
		const rasterLayer = rasterPanel.isOn ? rasterPanel.layer : undefined;
		const dataLayer = dataLayerPanel.layer;
		const isAnyOn = rasterPanel.isOn || dataLayer !== undefined;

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
				{isOpen && !rasterPanel.lookup.isPending ? (
					<LayersPanel
						dataLayerPanel={dataLayerPanel}
						id={panelId}
						openerRef={openerRef}
						rasterPanel={rasterPanel}
						ref={overlayRef}
					/>
				) : undefined}
				{dataLayer ? (
					<MapSourceDataLayer
						isAboveBasemapLabels={rasterLayer !== undefined}
						layer={dataLayer}
						opacity={dataLayerPanel.opacity}
					/>
				) : undefined}
				{rasterLayer ? (
					<MapSourceRaster
						layer={rasterLayer}
						opacity={rasterPanel.opacity}
						topId={rasterPanel.topId}
					/>
				) : undefined}
			</>
		);
	};

export const LayersControl: FC<{ position: ControlPosition }> = function LayersControl({
	position,
}) {
	const { rasterLayersUrl } = useMapConfig();

	return rasterLayersUrl ? (
		<LayersControlContent position={position} rasterLayersUrl={rasterLayersUrl} />
	) : undefined;
};
