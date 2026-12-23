import type { ReactNode } from 'react';

import { createContext, useContext, useEffect, useState } from 'react';
import { useStore } from 'zustand';

import type { MapStoreView } from '#lib/types.ts';
import type { MapDataStore } from '#store/store-factory.ts';

import { useMapConfig } from '#lib/config.tsx';
import { clearMissedViews } from '#lib/missed-views.ts';
import { usePageHide } from '#lib/page-hide.ts';
import { createMapStore } from '#store/store-factory.ts';
import { savedFilter } from '#store/store-saved-filter.ts';
import { readSavedScope, writeSavedScope } from '#store/store-saved-scope.ts';

const MapStoreContext = createContext<ReturnType<typeof createMapStore> | undefined>(undefined);

export function MapStoreProvider({ children, page }: { children: ReactNode; page: MapStoreView }) {
	const { host, mapId, scopeVersion } = useMapConfig();
	const [mapStore] = useState(() =>
		createMapStore({
			missedViews: host.readMissedViews(),
			page,
			savedFilter: savedFilter.read(mapId),
			savedScope: readSavedScope({ mapId, scopeVersion }),
		}),
	);

	usePageHide(() => {
		const state = mapStore.getState();

		savedFilter.write(mapId, state.filter);
		writeSavedScope({ mapId, scopeVersion }, state);
		clearMissedViews({ mapId, scopeVersion });
	});

	useEffect(
		() => () => {
			savedFilter.write(mapId, mapStore.getState().filter);
		},
		[mapId, mapStore],
	);

	return <MapStoreContext.Provider value={mapStore}>{children}</MapStoreContext.Provider>;
}

export function useMapStoreApi() {
	const store = useContext(MapStoreContext);

	if (!store) throw new Error('[Map] Map store used outside its provider');

	return store;
}

export function useMapStore<T>(selector: (state: MapDataStore) => T): T {
	return useStore(useMapStoreApi(), selector);
}
