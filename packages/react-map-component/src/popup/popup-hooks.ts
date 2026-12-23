import type { MapPopupItem, MapSourceItem } from '@spectralcodex/map-codec';
import type { LngLat } from 'maplibre-gl';

import { getMapRowLabel } from '@spectralcodex/map-codec';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';

import { useMapChunk, useMapRow } from '#data/data-query.ts';
import { useClickResolver } from '#host/host-click.ts';
import { useMapConfig } from '#lib/config.tsx';
import { useMeasuredValue } from '#lib/measured-value.ts';
import { getPopupCoordinates, getPopupLayout } from '#lib/popup-layout-factory.ts';
import {
	findPopupImageSources,
	getPopupImageSizes,
	getPopupImageSrcSet,
} from '#popup/popup-factory.ts';
import { selectSelectedId } from '#store/store-factory.ts';
import { useMapStore } from '#store/store.tsx';

export type MapPopupItemExtended = MapPopupItem &
	Pick<MapSourceItem['properties'], 'url'> & {
		popupCoordinates: LngLat;
		precision: number | undefined;
	};

const mapHoverPreloadDelayMs = 100;

function useDebouncedValue<T>(value: T, delayMs: number): T {
	const [debouncedValue, setDebouncedValue] = useState(value);

	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedValue(value);
		}, delayMs);

		return () => {
			clearTimeout(timer);
		};
	}, [value, delayMs]);

	return debouncedValue;
}

export function useMapCanvasPopup() {
	const selectedId = useMapStore(selectSelectedId);
	const selectedSourceItem = useMapRow(selectedId);
	const { data: chunkData, isLoading } = useMapChunk(selectedSourceItem?.properties.chunkKey);

	const popupItem = useMemo(() => {
		if (!selectedId || !selectedSourceItem) return;

		const { precision, url } = selectedSourceItem.properties;

		return {
			title: getMapRowLabel(selectedSourceItem.properties),
			...chunkData?.find((item) => item.id === selectedId),
			id: selectedId,
			popupCoordinates: getPopupCoordinates(selectedSourceItem),
			precision,
			url,
		} satisfies MapPopupItemExtended;
	}, [selectedId, chunkData, selectedSourceItem]);

	return { isLoading, popupItem };
}

export function useMapHoverPreload() {
	const { host, imageBaseUrl } = useMapConfig();
	const { current: map } = useMap();
	const hoveredId = useMapStore((state) => state.hoveredId);
	const resolve = useClickResolver();

	const debouncedHoveredId = useDebouncedValue(hoveredId, mapHoverPreloadDelayMs);

	const hoveredSourceItem = useMapRow(debouncedHoveredId);
	const { data: hoverChunkData } = useMapChunk(
		host.isHosted ? undefined : hoveredSourceItem?.properties.chunkKey,
	);

	const preloadedRef = useRef<Set<string>>(new Set());

	const preload = useEffectEvent((pointId: string, chunkData: Array<MapPopupItem> | undefined) => {
		if (!map || preloadedRef.current.has(pointId)) return;

		const outcome = resolve({ isPick: false, kind: 'point', pointId }, map.getMap());

		if (outcome.kind === 'open') {
			preloadedRef.current.add(pointId);
			host.prefetch(outcome.url);
			return;
		}

		if (outcome.kind !== 'popup') return;

		const popupImageSources = findPopupImageSources(chunkData, pointId);

		if (!popupImageSources) return;

		preloadedRef.current.add(pointId);

		// A detached image given srcset and sizes picks the same candidate the popup will, which warms the cache
		const preloadImage = new Image();
		const { maxWidthPx } = getPopupLayout(map.getContainer().clientWidth);

		preloadImage.sizes = getPopupImageSizes(maxWidthPx);
		preloadImage.srcset = getPopupImageSrcSet(popupImageSources, imageBaseUrl);
	});

	useEffect(() => {
		if (debouncedHoveredId) preload(debouncedHoveredId, hoverChunkData);
	}, [debouncedHoveredId, hoverChunkData]);
}

export function useMapPopupLayout() {
	const { current: map } = useMap();

	const listen = useCallback(
		(callback: () => void) => {
			map?.on('resize', callback);

			return () => {
				map?.off('resize', callback);
			};
		},
		[map],
	);

	const measureWidth = useCallback(() => map?.getContainer().clientWidth ?? 0, [map]);

	const containerWidth = useMeasuredValue(listen, measureWidth, 0);

	return getPopupLayout(containerWidth);
}
