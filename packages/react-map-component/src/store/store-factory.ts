import type { MapSourceItem } from '@spectralcodex/map-codec';

import { createStore } from 'zustand';

import type { MapFilter } from '#data/data-filter.ts';
import type { MapClickOutcome, MapHoverCluster, MapStoreView, MapView } from '#lib/types.ts';
import type { MapScopeState } from '#store/store-scope.ts';

import { defaultMapFilter } from '#data/data-filter.ts';
import { reduceMapScope, resolveMapScope } from '#store/store-scope.ts';

export interface MapDataStore extends MapDataState {
	actions: {
		applyClick: (outcome: MapClickOutcome) => void;
		closePopup: () => void;
		resolveScope: (items: ReadonlyArray<MapSourceItem>) => void;
		setCanvasLoading: (isCanvasLoading: boolean) => void;
		setFilter: (filter: Partial<MapFilter>) => void;
		setHoveredId: (hoveredId: string | undefined, hoveredCluster?: MapHoverCluster) => void;
		setOverlay: (overlay: MapOverlay, isOpen: boolean) => void;
		setPopupVisible: (isVisible: boolean) => void;
		setScopeEnabled: (isScopeEnabled: boolean) => void;
		syncView: (page: MapStoreView, items: ReadonlyArray<MapSourceItem> | undefined) => void;
	};
}

export type MapOverlay = 'context-menu' | 'filter' | 'layers' | 'search';

export type MapSurface =
	| { isVisible: boolean; kind: 'popup'; pointId: string }
	| { kind: 'none' }
	| { kind: 'overlay'; overlay: MapOverlay };

interface MapDataState extends MapScopeState, MapStoreView {
	filter: MapFilter;
	hoveredCluster: MapHoverCluster | undefined;
	hoveredId: string | undefined;
	isCanvasLoading: boolean;
	pin: [number, number] | undefined;
	surface: MapSurface;
}

const emptyTargetIds: Array<string> = [];

export function selectTargetIds({ view }: MapStoreView) {
	return view.targetIds ?? emptyTargetIds;
}

export function selectSelectedId({ surface }: Pick<MapDataState, 'surface'>) {
	return surface.kind === 'popup' ? surface.pointId : undefined;
}

export function isPopupHidden({ surface }: Pick<MapDataState, 'surface'>) {
	return surface.kind === 'popup' && !surface.isVisible;
}

export function isOverlayOpen({ surface }: Pick<MapDataState, 'surface'>, overlay: MapOverlay) {
	return surface.kind === 'overlay' && surface.overlay === overlay;
}

export function selectConnectionSubjectId(state: Pick<MapDataState, 'surface' | 'view'>) {
	return state.view.targetIds?.[0] ?? selectSelectedId(state);
}

export function isLabelledTarget(
	properties: Pick<MapSourceItem['properties'], 'id' | 'pointTitle'>,
	targetIds: ReadonlyArray<string>,
) {
	return properties.pointTitle !== undefined && targetIds.includes(properties.id);
}

export function selectScope({
	isScopeEnabled,
	scope,
}: Pick<MapDataState, 'isScopeEnabled' | 'scope'>) {
	return isScopeEnabled ? scope : undefined;
}

export function isScopePending({ pendingTargetIds }: Pick<MapDataState, 'pendingTargetIds'>) {
	return pendingTargetIds.length > 0;
}

const noSurface = { kind: 'none' } as const satisfies MapSurface;

const noPage: MapStoreView = { view: {}, viewKey: undefined };

const noScope: MapScopeState = { isScopeEnabled: true, pendingTargetIds: [], scope: undefined };

interface MapStoreOptions {
	missedViews?: ReadonlyArray<MapView>;
	page?: MapStoreView;
	savedFilter?: MapFilter | undefined;
	savedScope?: MapScopeState | undefined;
}

function getClickSurface(surface: MapSurface, outcome: MapClickOutcome): MapSurface {
	if (outcome.kind === 'popup') return { isVisible: true, kind: 'popup', pointId: outcome.pointId };

	if (outcome.kind === 'open' || outcome.kind === 'pin') return noSurface;

	return isOverlayOpen({ surface }, 'layers') ? surface : noSurface;
}

export function createMapStore({
	missedViews = [],
	page = noPage,
	savedFilter = defaultMapFilter,
	savedScope = noScope,
}: MapStoreOptions = {}) {
	let scopeState = savedScope;

	for (const view of [...missedViews, page.view]) {
		scopeState = reduceMapScope(scopeState, { view, viewKey: undefined }, undefined);
	}

	const state: MapDataState = {
		filter: savedFilter,
		hoveredCluster: undefined,
		hoveredId: undefined,
		isCanvasLoading: true,
		pin: undefined,
		surface: noSurface,
		...page,
		...scopeState,
	};

	return createStore<MapDataStore>()((set, get) => ({
		...state,
		actions: {
			applyClick: (outcome) => {
				set({
					surface: getClickSurface(get().surface, outcome),
					...(outcome.kind === 'expand-cluster' || outcome.kind === 'none'
						? {}
						: {
								hoveredCluster: undefined,
								hoveredId: undefined,
								pin: outcome.kind === 'pin' ? outcome.center : undefined,
							}),
					...(outcome.kind === 'open' && outcome.isScopeRestored ? { isScopeEnabled: true } : {}),
				});
			},
			closePopup: () => {
				if (get().surface.kind === 'popup') set({ surface: noSurface });
			},
			resolveScope: (items) => {
				const current = get();

				if (current.pendingTargetIds.length === 0) return;

				set(resolveMapScope(current, items));
			},
			setCanvasLoading: (isCanvasLoading) => {
				set({ isCanvasLoading });
			},
			setFilter: (filter) => {
				const { surface } = get();

				set({
					filter: { ...get().filter, ...filter },
					surface: surface.kind === 'popup' ? noSurface : surface,
				});
			},
			setHoveredId: (hoveredId, hoveredCluster) => {
				set({ hoveredCluster, hoveredId });
			},
			setOverlay: (overlay, isOpen) => {
				if (isOpen) {
					set({ surface: { kind: 'overlay', overlay } });
					return;
				}

				if (isOverlayOpen(get(), overlay)) set({ surface: noSurface });
			},
			setPopupVisible: (isVisible) => {
				const { surface } = get();

				if (surface.kind !== 'popup' || surface.isVisible === isVisible) return;

				set({ surface: { ...surface, isVisible } });
			},
			setScopeEnabled: (isScopeEnabled) => {
				set({ isScopeEnabled });
			},
			syncView: (page, items) => {
				const current = get();

				if (page.viewKey === current.viewKey) return;

				set({
					...reduceMapScope(current, page, items),
					pin: undefined,
					surface: noSurface,
					...page,
				});
			},
		},
	}));
}
