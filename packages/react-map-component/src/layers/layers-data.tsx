import type { ExpressionSpecification } from 'maplibre-gl';
import type { FC } from 'react';

import { useState } from 'react';
import { Layer, Source } from 'react-map-gl/maplibre';

import type { DataLayerChoices } from '#layers/layers-saved.ts';
import type { MapDataLayer } from '#lib/types.ts';

import { LayerChoice, LayerOpacity } from '#layers/layers-choice.tsx';
import { readSavedDataLayer, writeSavedDataLayer } from '#layers/layers-saved.ts';
import { getCanvasPalette } from '#lib/canvas-palette.ts';
import { useMapConfig } from '#lib/config.tsx';
import { useIsDarkMode } from '#lib/dark-mode.ts';
import { usePageHide } from '#lib/page-hide.ts';
import { dataLayerSlotId, dataLayerUnderLabelsSlotId } from '#source/source-config.ts';

const densestOpacity = 0.8;

function getLevelOpacities({ levels }: MapDataLayer, opacity: number) {
	return levels.map((_level, index) => ((index + 1) / levels.length) * densestOpacity * opacity);
}

function getFillOpacity(layer: MapDataLayer, opacity: number): ExpressionSpecification {
	const opacities = getLevelOpacities(layer, opacity);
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
		layer: layers.find(({ id }) => id === choices.layerId),
		layers,
		opacity: choices.opacity,
		updateChoices: (changes: Partial<DataLayerChoices>) => {
			setChoices((current) => ({ ...current, ...changes }));
		},
	};
}

type DataLayerPanelState = ReturnType<typeof useDataLayerPanel>;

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
	panel: { layer, layers, opacity, updateChoices },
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
							updateChoices({ layerId: id === layer?.id ? undefined : id });
						}}
						tooltip={tooltip}
					/>
				))}
			</div>
			{layer ? (
				<>
					<DataLayerLegend layer={layer} opacity={opacity} />
					<LayerOpacity
						onChange={(value) => {
							updateChoices({ opacity: value });
						}}
						opacity={opacity}
					/>
				</>
			) : undefined}
		</div>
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
