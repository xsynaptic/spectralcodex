import { namedFlavor } from '@protomaps/basemaps';
import { expect, test } from 'vitest';

import { getBasemapLayers } from '#lib/protomaps.ts';
import {
	addMapSlots,
	dataLayerSlotId,
	dataLayerUnderLabelsSlotId,
	MapSlotIdEnum,
	rasterSlotId,
} from '#source/source-config.ts';

const basemapLayers = getBasemapLayers(namedFlavor('light'), 'en');
const upperSlotIds = [
	rasterSlotId,
	dataLayerSlotId,
	MapSlotIdEnum.Divisions,
	MapSlotIdEnum.Connections,
	MapSlotIdEnum.Points,
	MapSlotIdEnum.Labels,
];

test('a Data Layer slot parts the basemap labels from everything beneath them', () => {
	const layers = addMapSlots(basemapLayers);
	const slotIndex = layers.findIndex(({ id }) => id === dataLayerUnderLabelsSlotId);
	const labels = layers.slice(slotIndex + 1, -upperSlotIds.length);

	expect(layers.slice(0, slotIndex).some(({ type }) => type === 'symbol')).toBe(false);
	expect(labels.length).toBeGreaterThan(0);
	expect(labels.every(({ type }) => type === 'symbol')).toBe(true);
});

test('the other slots sit above the whole basemap, in drawing order', () => {
	const ids = addMapSlots(basemapLayers).map(({ id }) => id);

	expect(ids.slice(-upperSlotIds.length)).toEqual(upperSlotIds);
	expect(ids.filter((id) => id !== dataLayerUnderLabelsSlotId)).toEqual([
		...basemapLayers.map(({ id }) => id),
		...upperSlotIds,
	]);
});

test('every slot is still there without a basemap', () => {
	expect(addMapSlots([]).map(({ id }) => id)).toEqual([
		dataLayerUnderLabelsSlotId,
		...upperSlotIds,
	]);
});
