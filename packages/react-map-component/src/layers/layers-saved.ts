import { useState } from 'react';

import type { SavedState } from '#lib/saved-state.ts';

import { useMapConfig } from '#lib/config.tsx';
import {
	mapDataLayerStorageKeyPrefix,
	mapPointsStorageKeyPrefix,
	mapRasterStorageKeyPrefix,
} from '#lib/constants.ts';
import { usePageHide } from '#lib/page-hide.ts';
import { createSavedState } from '#lib/saved-state.ts';

export interface RasterChoices {
	isOn: boolean;
	layerId: string | undefined;
	opacity: number;
	topId: string | undefined;
	year: number | undefined;
}

export interface DataLayerChoices {
	isOn: boolean;
	layerId: string | undefined;
	opacity: number;
}

interface PointsChoices {
	isOn: boolean;
}

const defaultOpacity = 1;

export const defaultPointsChoices: PointsChoices = { isOn: true };

export const defaultDataLayerChoices: DataLayerChoices = {
	isOn: false,
	layerId: undefined,
	opacity: defaultOpacity,
};

export const defaultRasterChoices: RasterChoices = {
	...defaultDataLayerChoices,
	topId: undefined,
	year: undefined,
};

function parseOpacity(value: unknown) {
	return typeof value === 'number' && value >= 0 && value <= 1 ? value : defaultOpacity;
}

function parseString(value: unknown) {
	return typeof value === 'string' ? value : undefined;
}

function parseYear(value: unknown) {
	return typeof value === 'number' && Number.isSafeInteger(value) ? value : undefined;
}

export const savedRasterLayer = createSavedState<RasterChoices>({
	parse: ({ isOn, layerId, opacity, topId, year }) => ({
		isOn: isOn === true,
		layerId: parseString(layerId),
		opacity: parseOpacity(opacity),
		topId: parseString(topId),
		year: parseYear(year),
	}),
	prefix: mapRasterStorageKeyPrefix,
});

export const savedDataLayer = createSavedState<DataLayerChoices>({
	parse: ({ isOn, layerId, opacity }) => ({
		isOn: isOn === true,
		layerId: parseString(layerId),
		opacity: parseOpacity(opacity),
	}),
	prefix: mapDataLayerStorageKeyPrefix,
});

export const savedPoints = createSavedState<PointsChoices>({
	parse: ({ isOn }) => ({ isOn: isOn !== false }),
	prefix: mapPointsStorageKeyPrefix,
});

export function useSavedChoices<Choices extends object>(
	savedChoices: SavedState<Choices>,
	defaultChoices: Choices,
) {
	const { mapId } = useMapConfig();
	const [choices, setChoices] = useState(() => savedChoices.read(mapId) ?? defaultChoices);

	usePageHide(() => {
		savedChoices.write(mapId, choices);
	});

	function updateChoices(changes: Partial<Choices>) {
		setChoices((current) => ({ ...current, ...changes }));
	}

	return { choices, updateChoices };
}
