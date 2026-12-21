import type { ReactNode } from 'react';

import { createContext, useContext, useEffect, useState } from 'react';
import { useStore } from 'zustand';

import type { MapStoreView } from '#lib/types.ts';
import type { MapDataStore } from '#store/store-factory.ts';

import { useMapConfig } from '#lib/config.tsx';
import { createMapStore } from '#store/store-factory.ts';
import { readSavedFilter, writeSavedFilter } from '#store/store-saved-filter.ts';
import { readSavedScope, writeSavedScope } from '#store/store-saved-scope.ts';

const MapStoreContext = createContext<ReturnType<typeof createMapStore> | undefined>(undefined);

export function MapStoreProvider({ children, page }: { children: ReactNode; page: MapStoreView }) {
	const { mapId, scopeVersion } = useMapConfig();
	const [mapStore] = useState(() =>
		createMapStore({
			page,
			savedFilter: readSavedFilter(mapId),
			savedScope: readSavedScope({ mapId, scopeVersion }),
		}),
	);

	useEffect(() => {
		function saveState() {
			const state = mapStore.getState();

			writeSavedFilter(mapId, state.filter);
			writeSavedScope({ mapId, scopeVersion }, state);
		}

		addEventListener('pagehide', saveState);

		return () => {
			removeEventListener('pagehide', saveState);
			writeSavedFilter(mapId, mapStore.getState().filter);
		};
	}, [mapId, mapStore, scopeVersion]);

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
