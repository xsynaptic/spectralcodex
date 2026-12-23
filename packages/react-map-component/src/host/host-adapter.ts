import * as R from 'remeda';

import type { MapComponentProps, MapHost, MapHostControlName } from '#lib/types.ts';

import { parseMapView } from '#host/host-view.ts';
import {
	mapControlEventName,
	mapOpenEventName,
	mapPrefetchEventName,
	mapViewAttribute,
} from '#lib/constants.ts';
import { readMissedViewKeys } from '#lib/missed-views.ts';

function send(name: MapHostControlName) {
	document.dispatchEvent(new CustomEvent(mapControlEventName, { detail: { name } }));
}

export function createMapHost({
	controls = [],
	host,
	isDev,
	mapId,
	scopeVersion,
	targetIds,
}: MapComponentProps): MapHost {
	if (!host) {
		const view = { view: targetIds ? { targetIds } : {}, viewKey: undefined };

		return {
			controls,
			fullscreenContainerId: undefined,
			isHosted: false,
			open: R.doNothing(),
			prefetch: R.doNothing(),
			readMissedViews: () => [],
			readView: () => view,
			send,
		};
	}

	return {
		controls,
		fullscreenContainerId: host.fullscreenContainerId,
		isHosted: true,
		open: (url) => {
			document.dispatchEvent(new CustomEvent(mapOpenEventName, { detail: { url } }));
		},
		prefetch: (url) => {
			document.dispatchEvent(new CustomEvent(mapPrefetchEventName, { detail: { url } }));
		},
		readMissedViews: () =>
			readMissedViewKeys({ mapId, scopeVersion }).map((viewKey) => parseMapView(viewKey, isDev)),
		readView: () => {
			const viewKey =
				typeof document === 'undefined'
					? undefined
					: (document.documentElement.getAttribute(mapViewAttribute) ?? undefined);

			return { view: parseMapView(viewKey, isDev), viewKey };
		},
		send,
	};
}
