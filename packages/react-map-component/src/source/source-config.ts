import type { BackgroundLayerSpecification, LayerSpecification } from 'maplibre-gl';

export const MapLayerIdEnum = {
	Clusters: 'clusters',
	ClustersLabel: 'clusters-label',
	ConnectionsBand: 'connections-band',
	ConnectionsLine: 'connections-line',
	DivisionHalo: 'division-halo',
	DivisionMask: 'division-mask',
	DivisionOutline: 'division-outline',
	Points: 'points',
	PointsImage: 'points-image',
	PointsTarget: 'points-target',
	TargetsLabel: 'targets-label',
} as const satisfies Record<string, string>;

export const MapSourceIdEnum = {
	ConnectionCollection: 'connectionCollection',
	DivisionCollection: 'divisionCollection',
	PointCollection: 'pointCollection',
} as const;

export const MapSlotIdEnum = {
	Connections: 'slot-connections',
	Divisions: 'slot-divisions',
	Labels: 'slot-labels',
	Points: 'slot-points',
} as const;

export const dataLayerSlotId = 'slot-data-layer';
export const dataLayerUnderLabelsSlotId = 'slot-data-layer-under-labels';
export const rasterSlotId = 'slot-raster';

function getSlotLayer(id: string): BackgroundLayerSpecification {
	return { id, layout: { visibility: 'none' }, type: 'background' };
}

function addDevSlots(basemapLayers: Array<LayerSpecification>) {
	const firstLabelIndex = basemapLayers.findIndex(({ type }) => type === 'symbol');
	const labelsIndex = firstLabelIndex === -1 ? basemapLayers.length : firstLabelIndex;

	return [
		...basemapLayers.slice(0, labelsIndex),
		getSlotLayer(dataLayerUnderLabelsSlotId),
		...basemapLayers.slice(labelsIndex),
		getSlotLayer(rasterSlotId),
		getSlotLayer(dataLayerSlotId),
	];
}

export function addMapSlots(basemapLayers: Array<LayerSpecification>): Array<LayerSpecification> {
	return [
		...(import.meta.env.DEV ? addDevSlots(basemapLayers) : basemapLayers),
		getSlotLayer(MapSlotIdEnum.Divisions),
		getSlotLayer(MapSlotIdEnum.Connections),
		getSlotLayer(MapSlotIdEnum.Points),
		getSlotLayer(MapSlotIdEnum.Labels),
	];
}

export const mapInteractiveLayerIds = [
	MapLayerIdEnum.Clusters,
	MapLayerIdEnum.PointsTarget,
	MapLayerIdEnum.Points,
	MapLayerIdEnum.PointsImage,
] as const;
