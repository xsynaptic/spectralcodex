import type { FC } from 'react';

import { useState } from 'react';

import type { MapDataLayer } from '#lib/types.ts';

import { LayerChoice, LayerOpacity } from '#controls/controls-layer-options.tsx';
import { readSavedDataLayer, writeSavedDataLayer } from '#controls/controls-saved-layers.ts';
import { getCanvasPalette } from '#lib/canvas-palette.ts';
import { useMapConfig } from '#lib/config.tsx';
import { useIsDarkMode } from '#lib/dark-mode.ts';
import { usePageHide } from '#lib/page-hide.ts';
import { getLevelOpacities } from '#source/source-data-layer.tsx';

export function useDataLayerPanel() {
	const { dataLayers = [], mapId } = useMapConfig();
	const [saved] = useState(() => readSavedDataLayer(mapId));
	const [layerId, setLayerId] = useState(saved.layerId);
	const [opacity, setOpacity] = useState(saved.opacity);

	usePageHide(() => {
		writeSavedDataLayer(mapId, { layerId, opacity });
	});

	return {
		layer: dataLayers.find(({ id }) => id === layerId),
		layers: dataLayers,
		opacity,
		setLayerId,
		setOpacity,
	};
}

export type DataLayerPanelState = ReturnType<typeof useDataLayerPanel>;

const DataLayerLegend: FC<{ layer: MapDataLayer; opacity: number }> = function DataLayerLegend({
	layer,
	opacity,
}) {
	const { levels, unit } = layer;
	const { dataLayer: color } = getCanvasPalette(useIsDarkMode());

	return (
		<div className="map-data-layer-legend">
			<div aria-hidden="true" className="map-data-layer-swatches">
				{getLevelOpacities(layer, opacity).map((levelOpacity, index) => (
					<span key={levels[index]} style={{ backgroundColor: color, opacity: levelOpacity }} />
				))}
			</div>
			<span>{levels.at(0)?.toLocaleString('en')}</span>
			<span>
				{levels.at(-1)?.toLocaleString('en')}+ {unit}
			</span>
		</div>
	);
};

export const DataLayerSection: FC<{ panel: DataLayerPanelState }> = function DataLayerSection({
	panel: { layer, layers, opacity, setLayerId, setOpacity },
}) {
	if (layers.length === 0) return;

	return (
		<div className="map-data-layer">
			<div aria-label="Data" className="map-layer-choices" role="group">
				{layers.map(({ id, label, tooltip }) => (
					<LayerChoice
						isSelected={id === layer?.id}
						key={id}
						label={label}
						onChoose={() => {
							setLayerId(id === layer?.id ? undefined : id);
						}}
						tooltip={tooltip}
					/>
				))}
			</div>
			{layer ? (
				<>
					<DataLayerLegend layer={layer} opacity={opacity} />
					<LayerOpacity onChange={setOpacity} opacity={opacity} />
				</>
			) : undefined}
		</div>
	);
};
