import type { MapSourceItem } from '@spectralcodex/map-codec';
import type { Map as MaplibreMap } from 'maplibre-gl';
import type { MouseEvent } from 'react';

import { getMapRowById } from '@spectralcodex/map-codec';
import { useCallback } from 'react';
import { useMap } from 'react-map-gl/maplibre';

import type { MapClickHit } from '#host/host-click-factory.ts';

import { useReadMapRows } from '#data/data-query.ts';
import { resolveClick } from '#host/host-click-factory.ts';
import { isHostPageHidden, isHostPointPreview, readHostInset } from '#host/host-inset.ts';
import { getCameraEase, getCameraZoom } from '#lib/camera.ts';
import { useMapConfig } from '#lib/config.tsx';
import { mapPopupEasePaddingPx } from '#lib/constants.ts';
import { getPopupCoordinates, getPopupLayout } from '#lib/popup-layout-factory.ts';
import { useTrackMap } from '#lib/track-hook.ts';
import { selectTargetIds } from '#store/store-factory.ts';
import { useMapStore, useMapStoreApi } from '#store/store.tsx';

function easeToPopup(
	map: MaplibreMap,
	row: MapSourceItem | undefined,
	setPopupVisible: (isVisible: boolean) => void,
) {
	if (!row) return;

	// Calling `stop()` fires the running ease's `moveend` right away, before the listener below is added
	map.stop();

	setPopupVisible(false);

	// Under reduced motion MapLibre zeroes the duration and fires `moveend` synchronously inside `easeTo`
	void map.once('moveend', () => {
		setPopupVisible(true);
	});

	const container = map.getContainer();
	const { isNarrow } = getPopupLayout(container.clientWidth);

	// MapLibre keeps this padding after the ease, so it has to include the Sheet's inset for the page that opens next
	const inset = readHostInset(container);

	map.easeTo({
		center: getPopupCoordinates(row),
		duration: 150,
		padding: isNarrow
			? { bottom: Math.max(inset, mapPopupEasePaddingPx), left: 0, right: 0, top: 0 }
			: { bottom: inset, left: 0, right: mapPopupEasePaddingPx, top: 0 },
	});
}

function easeToPin(map: MaplibreMap, center: [number, number]) {
	map.easeTo(getCameraEase(map, center, getCameraZoom(map.getZoom(), map.getMaxZoom())));
}

export function useClickResolver() {
	const { host } = useMapConfig();
	const store = useMapStoreApi();
	const readRows = useReadMapRows();

	return useCallback(
		(hit: MapClickHit, map: MaplibreMap) => {
			const state = store.getState();
			const rows = readRows();
			const row = rows && hit.kind === 'point' ? getMapRowById(rows, hit.pointId) : undefined;

			return resolveClick({
				canOpen: host.isHosted,
				hit,
				isPageHidden: isHostPageHidden(map.getContainer()),
				isPointPreview: isHostPointPreview(map.getContainer()),
				pointUrl: row?.properties.url,
				scopeUrl: state.scope?.url,
				targetIds: selectTargetIds(state),
			});
		},
		[host, readRows, store],
	);
}

export function useMapClick() {
	const { host } = useMapConfig();
	const { applyClick, setPopupVisible } = useMapStore((state) => state.actions);
	const readRows = useReadMapRows();
	const resolve = useClickResolver();
	const trackMap = useTrackMap();

	return useCallback(
		(hit: MapClickHit, map: MaplibreMap) => {
			const outcome = resolve(hit, map);

			applyClick(outcome);

			switch (outcome.kind) {
				case 'open': {
					host.open(outcome.url);
					break;
				}
				case 'pin': {
					easeToPin(map, outcome.center);
					break;
				}
				case 'popup': {
					const rows = readRows();
					const row = rows ? getMapRowById(rows, outcome.pointId) : undefined;
					const url = row?.properties.url;

					if (url) trackMap({ data: { location: url }, name: 'map-popup-open' });
					if (outcome.isEased) easeToPopup(map, row, setPopupVisible);
					break;
				}
			}

			return outcome;
		},
		[applyClick, host, readRows, resolve, setPopupVisible, trackMap],
	);
}

export function useMapLinkClick(url: string) {
	const { current: map } = useMap();
	const click = useMapClick();

	return (event: MouseEvent<HTMLAnchorElement>) => {
		if (!map || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

		if (click({ kind: 'link', url }, map.getMap()).kind === 'open') event.preventDefault();
	};
}
