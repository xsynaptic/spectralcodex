import type { ExpressionSpecification } from 'maplibre-gl';
import type { CSSProperties, FC } from 'react';

import { useState } from 'react';
import { Layer, Source } from 'react-map-gl/maplibre';

import type { DataLayerChoices } from '#layers/layers-saved.ts';
import type { MapDataLayer } from '#lib/types.ts';

import { ControlTile } from '#controls/controls-tile.tsx';
import { readSavedDataLayer, writeSavedDataLayer } from '#layers/layers-saved.ts';
import { LayersSection } from '#layers/layers-section.tsx';
import { getCanvasPalette } from '#lib/canvas-palette.ts';
import { useMapConfig } from '#lib/config.tsx';
import { useIsDarkMode } from '#lib/dark-mode.ts';
import { usePageHide } from '#lib/page-hide.ts';
import { dataLayerSlotId, dataLayerUnderLabelsSlotId } from '#source/source-config.ts';

const label = 'Data';

const densestOpacity = 0.8;

function getFillOpacity(layer: MapDataLayer, opacity: number): ExpressionSpecification {
	const opacities = layer.levels.map(
		(_level, index) => ((index + 1) / layer.levels.length) * densestOpacity * opacity,
	);
	const stops = layer.levels.flatMap((level, index) => {
		const beneath = opacities[index - 1] ?? 0;

		return [level, 1 - (1 - (opacities[index] ?? 0)) / (1 - beneath)];
	});

	return ['step', ['get', 'level'], 0, ...stops];
}

export function useDataLayerPanel(layers: Array<MapDataLayer>) {
	const { mapId } = useMapConfig();
	const [choices, setChoices] = useState(() => readSavedDataLayer(mapId));

	usePageHide(() => {
		writeSavedDataLayer(mapId, choices);
	});

	return {
		choices,
		layer: layers.find(({ id }) => id === choices.layerId) ?? layers[0],
		layers,
		updateChoices: (changes: Partial<DataLayerChoices>) => {
			setChoices((current) => ({ ...current, ...changes }));
		},
	};
}

type DataLayerPanelState = ReturnType<typeof useDataLayerPanel>;

interface DataTilesStyle extends CSSProperties {
	'--map-tile-color': string;
}

export const DataLayerSection: FC<{ panel: DataLayerPanelState }> = function DataLayerSection({
	panel: { choices, layer, layers, updateChoices },
}) {
	const { isOn, opacity } = choices;
	const { dataLayer: color } = getCanvasPalette(useIsDarkMode());

	if (!layer) return;

	const style: DataTilesStyle = { '--map-tile-color': color };

	return (
		<LayersSection
			isOn={isOn}
			label={label}
			onOpacityChange={(value) => {
				updateChoices({ opacity: value });
			}}
			onToggle={() => {
				updateChoices({ isOn: !isOn, layerId: layer.id });
			}}
			opacity={opacity}
		>
			<div aria-label={label} className="map-control-tiles" role="group" style={style}>
				{layers.map(({ id, label: layerLabel, tooltip }) => (
					<ControlTile
						isHeld={!isOn && id === layer.id}
						isPressed={isOn && id === layer.id}
						key={id}
						label={layerLabel}
						onPress={() => {
							updateChoices({ isOn: true, layerId: id });
						}}
						tooltip={tooltip}
					/>
				))}
			</div>
		</LayersSection>
	);
};

export const DataLayerSource: FC<{
	isAboveBasemapLabels: boolean;
	layer: MapDataLayer;
	opacity: number;
}> = function DataLayerSource({ isAboveBasemapLabels, layer, opacity }) {
	const palette = getCanvasPalette(useIsDarkMode());

	return (
		<Source
			attribution={layer.attribution}
			data={layer.url}
			id={layer.id}
			key={layer.id}
			type="geojson"
		>
			<Layer
				beforeId={isAboveBasemapLabels ? dataLayerSlotId : dataLayerUnderLabelsSlotId}
				id={layer.id}
				paint={{ 'fill-color': palette.dataLayer, 'fill-opacity': getFillOpacity(layer, opacity) }}
				type="fill"
			/>
		</Source>
	);
};
