import { fc, test } from '@fast-check/vitest';
import { LocationStatusEnum } from '@spectralcodex/shared/map';
import { describe, expect } from 'vitest';

import type { MapClickOutcome, MapScope } from '#lib/types.ts';
import type { MapDataStore, MapOverlay, MapSurface } from '#store/store-factory.ts';

import { makeMapSourceItem } from '#lib/map-test-utils.ts';
import { createMapStore, selectSelectedId } from '#store/store-factory.ts';

function popupOf(pointId: string) {
	return { isEased: false, kind: 'popup', pointId } as const;
}

describe('createMapStore', () => {
	test('a filter change drops the popup, whose Point may be filtered out', () => {
		const store = createMapStore();
		const { applyClick, setFilter } = store.getState().actions;

		applyClick(popupOf('location-1'));
		setFilter({ shownStatuses: [LocationStatusEnum.Abandoned] });
		expect(selectSelectedId(store.getState())).toBeUndefined();

		applyClick(popupOf('location-2'));
		setFilter({ rating: 3 });
		expect(selectSelectedId(store.getState())).toBeUndefined();
		expect(store.getState().filter).toEqual({
			objective: 1,
			precision: 5,
			rating: 3,
			shownStatuses: [LocationStatusEnum.Abandoned],
		});
	});

	test('one overlay at a time: the popup, the filter menu and search each close the others', () => {
		const store = createMapStore();
		const { applyClick, setOverlay } = store.getState().actions;
		const overlays = () => store.getState().surface;

		applyClick(popupOf('location-1'));
		setOverlay('search', true);
		expect(overlays()).toEqual({ kind: 'overlay', overlay: 'search' });

		setOverlay('filter', true);
		expect(overlays()).toEqual({ kind: 'overlay', overlay: 'filter' });

		applyClick(popupOf('location-2'));
		expect(overlays()).toEqual({ isVisible: true, kind: 'popup', pointId: 'location-2' });
	});

	test('closing one overlay leaves another that has since opened', () => {
		const store = createMapStore();
		const { setOverlay } = store.getState().actions;

		setOverlay('search', true);
		setOverlay('filter', false);
		expect(store.getState().surface).toEqual({ kind: 'overlay', overlay: 'search' });
	});

	test('any click dismisses the filter menu or search before its outcome applies', () => {
		const store = createMapStore();
		const { applyClick, setOverlay } = store.getState().actions;

		setOverlay('filter', true);
		applyClick({ kind: 'clear' });
		expect(store.getState().surface).toEqual({ kind: 'none' });

		setOverlay('search', true);
		applyClick({ center: [0, 0], clusterId: 1, kind: 'expand-cluster' });
		expect(store.getState().surface).toEqual({ kind: 'none' });
	});

	test('the layers panel survives empty and cluster clicks, but a Point, a page or a Pin closes it', () => {
		const store = createMapStore();
		const { applyClick, setOverlay } = store.getState().actions;
		const layersOpen = { kind: 'overlay', overlay: 'layers' } as const;

		setOverlay('layers', true);
		applyClick({ kind: 'clear' });
		applyClick({ kind: 'none' });
		applyClick({ center: [0, 0], clusterId: 1, kind: 'expand-cluster' });
		expect(store.getState().surface).toEqual(layersOpen);

		applyClick(popupOf('location-1'));
		expect(store.getState().surface).toEqual({
			isVisible: true,
			kind: 'popup',
			pointId: 'location-1',
		});

		setOverlay('layers', true);
		applyClick({ isScopeRestored: false, kind: 'open', url: '/other/' });
		expect(store.getState().surface).toEqual({ kind: 'none' });

		setOverlay('layers', true);
		applyClick({ center: [0, 0], kind: 'pin' });
		expect(store.getState().surface).toEqual({ kind: 'none' });
	});

	test('opening a popup clears the hover label, but expanding a cluster keeps it', () => {
		const store = createMapStore();
		const { applyClick, setHoveredId } = store.getState().actions;

		setHoveredId('location-1');
		applyClick(popupOf('location-1'));
		expect(store.getState().hoveredId).toBeUndefined();

		setHoveredId('cluster-1');
		applyClick({ center: [0, 0], clusterId: 1, kind: 'expand-cluster' });
		expect(store.getState().hoveredId).toBe('cluster-1');
	});

	test('opening the held Scope page turns the Scope back on', () => {
		const store = createMapStore();
		const { applyClick, setScopeEnabled } = store.getState().actions;

		setScopeEnabled(false);
		applyClick({ isScopeRestored: false, kind: 'open', url: '/other/' });
		expect(store.getState().isScopeEnabled).toBe(false);

		applyClick({ isScopeRestored: true, kind: 'open', url: '/regions/tainan/' });
		expect(store.getState().isScopeEnabled).toBe(true);
	});

	test('closing a hidden popup leaves no surface for a late reveal to show', () => {
		const store = createMapStore();
		const { applyClick, closePopup, setPopupVisible } = store.getState().actions;

		applyClick(popupOf('location-1'));
		setPopupVisible(false);

		closePopup();
		setPopupVisible(true);
		expect(store.getState().surface).toEqual({ kind: 'none' });
	});
});

describe('syncView', () => {
	const region: MapScope = {
		rule: { interval: [10, 19], type: 'region' },
		title: 'Tainan',
		url: '/regions/tainan/',
	};
	const items = [makeMapSourceItem({ id: 'mine', regionOrdinals: [40], title: 'Mine' })];
	const regionPage = { view: { scope: region }, viewKey: 'region' };
	const minePage = { view: { targetIds: ['mine'] }, viewKey: 'mine' };

	test('a new view clears the selection and closes the filter panel', () => {
		const store = createMapStore({ page: regionPage });
		const { applyClick, setOverlay, syncView } = store.getState().actions;

		applyClick(popupOf('location-1'));
		syncView(minePage, items);
		expect(store.getState()).toMatchObject({ surface: { kind: 'none' }, view: minePage.view });

		setOverlay('filter', true);
		syncView(regionPage, items);
		expect(store.getState().surface).toEqual({ kind: 'none' });
	});

	test('the same view again leaves the selection, the filter panel and a Scope turned off alone', () => {
		const store = createMapStore({ page: regionPage });
		const { applyClick, setOverlay, setScopeEnabled, syncView } = store.getState().actions;
		const { view } = store.getState();

		setScopeEnabled(false);
		applyClick(popupOf('location-1'));
		syncView({ ...regionPage, view: { scope: region } }, items);
		expect(store.getState().isScopeEnabled).toBe(false);
		expect(selectSelectedId(store.getState())).toBe('location-1');
		expect(store.getState().view).toBe(view);

		setOverlay('filter', true);
		syncView(regionPage, items);
		expect(store.getState().surface).toEqual({ kind: 'overlay', overlay: 'filter' });
	});
});

describe('pin', () => {
	const center: [number, number] = [120.1, 24.1];

	function createPinStore() {
		const store = createMapStore();

		store.getState().actions.applyClick({ center, kind: 'pin' });

		return store;
	}

	test('stays while the reader opens menus, filters, expands clusters and clicks a lone Target', () => {
		const store = createPinStore();
		const { applyClick, setFilter, setOverlay } = store.getState().actions;

		setOverlay('filter', true);
		setFilter({ rating: 2 });
		applyClick({ center: [0, 0], clusterId: 1, kind: 'expand-cluster' });
		applyClick({ kind: 'none' });
		expect(store.getState().pin).toEqual(center);
	});

	test('goes on a click elsewhere or another view', () => {
		const clicked = createPinStore();
		const navigated = createPinStore();

		clicked.getState().actions.applyClick({ kind: 'clear' });
		navigated.getState().actions.syncView({ view: {}, viewKey: 'elsewhere' }, undefined);
		expect(clicked.getState().pin).toBeUndefined();
		expect(navigated.getState().pin).toBeUndefined();
	});
});

function getIdentity(surface: MapSurface) {
	if (surface.kind === 'popup') return `popup ${surface.pointId}`;
	if (surface.kind === 'overlay') return `overlay ${surface.overlay}`;

	return 'none';
}

describe('surface rules over any sequence of steps', () => {
	const overlays = [
		'context-menu',
		'filter',
		'layers',
		'search',
	] as const satisfies Array<MapOverlay>;
	const views = [
		{ view: {}, viewKey: undefined },
		{ view: { targetIds: ['location-1'] }, viewKey: 'location-1' },
	];
	const clickOutcomes = [
		{ kind: 'clear' },
		{ kind: 'none' },
		{ center: [0, 0], clusterId: 1, kind: 'expand-cluster' },
		{ isScopeRestored: false, kind: 'open', url: '/elsewhere/' },
		{ center: [120.1, 24.1], kind: 'pin' },
	] as const satisfies Array<MapClickOutcome>;

	const step = fc.oneof(
		fc.record({ kind: fc.constant('pick'), pointId: fc.constantFrom('location-1', 'location-2') }),
		fc.record({ kind: fc.constant('click'), outcome: fc.constantFrom(...clickOutcomes) }),
		fc.record({ kind: fc.constantFrom('close', 'filter', 'hide', 'reveal') }),
		fc.record({
			isOpen: fc.boolean(),
			kind: fc.constant('overlay'),
			overlay: fc.constantFrom(...overlays),
		}),
		fc.record({ kind: fc.constant('sync'), viewIndex: fc.constantFrom(0, 1) }),
	);

	type Step = typeof step extends fc.Arbitrary<infer Next> ? Next : never;

	function takeStep(actions: MapDataStore['actions'], next: Step) {
		switch (next.kind) {
			case 'click': {
				actions.applyClick(next.outcome);
				break;
			}
			case 'close': {
				actions.closePopup();
				break;
			}
			case 'filter': {
				actions.setFilter({ rating: 2 });
				break;
			}
			case 'hide':
			case 'reveal': {
				actions.setPopupVisible(next.kind === 'reveal');
				break;
			}
			case 'overlay': {
				actions.setOverlay(next.overlay, next.isOpen);
				break;
			}
			case 'pick': {
				actions.applyClick({ isEased: true, kind: 'popup', pointId: next.pointId });
				break;
			}
			case 'sync': {
				actions.syncView(views[next.viewIndex] ?? { view: {}, viewKey: undefined }, undefined);
				break;
			}
		}
	}

	function expectOpenedOnlyByItsOpener(before: MapSurface, after: MapSurface, next: Step) {
		if (after.kind === 'none' || getIdentity(after) === getIdentity(before)) return;

		if (after.kind === 'popup') {
			expect(next).toMatchObject({ kind: 'pick', pointId: after.pointId });
			expect(after.isVisible).toBe(true);
			return;
		}

		expect(next).toMatchObject({ isOpen: true, kind: 'overlay', overlay: after.overlay });
	}

	function expectVisibilityKeepsTheSurface(before: MapSurface, after: MapSurface, next: Step) {
		if (next.kind !== 'hide' && next.kind !== 'reveal') return;

		expect(getIdentity(after)).toBe(getIdentity(before));

		if (after.kind === 'popup') expect(after.isVisible).toBe(next.kind === 'reveal');
	}

	function expectHiddenOnlyByHide(before: MapSurface, after: MapSurface, next: Step) {
		if (after.kind !== 'popup' || after.isVisible || next.kind === 'hide') return;

		expect(before).toEqual(after);
	}

	function expectClicksToDismiss(before: MapSurface, after: MapSurface, next: Step) {
		if (next.kind !== 'click') return;

		const isLayersKept =
			getIdentity(before) === 'overlay layers' &&
			next.outcome.kind !== 'open' &&
			next.outcome.kind !== 'pin';

		expect(after).toEqual(isLayersKept ? before : { kind: 'none' });
	}

	function expectStepsToCloseOnlyTheirOwn(before: MapSurface, after: MapSurface, next: Step) {
		if (next.kind === 'close' || next.kind === 'filter') {
			expect(after).toEqual(before.kind === 'popup' ? { kind: 'none' } : before);
		}

		if (next.kind === 'overlay' && !next.isOpen) {
			const isOwn = getIdentity(before) === `overlay ${next.overlay}`;

			expect(after).toEqual(isOwn ? { kind: 'none' } : before);
		}
	}

	test('surfaces open only through their openers, hide only when told, close only by their own steps, and every other click dismisses all but the layers panel', () => {
		fc.assert(
			fc.property(fc.array(step, { maxLength: 24 }), (steps) => {
				const store = createMapStore();

				for (const next of steps) {
					const before = store.getState().surface;

					takeStep(store.getState().actions, next);

					const after = store.getState().surface;

					expectOpenedOnlyByItsOpener(before, after, next);
					expectVisibilityKeepsTheSurface(before, after, next);
					expectHiddenOnlyByHide(before, after, next);
					expectClicksToDismiss(before, after, next);
					expectStepsToCloseOnlyTheirOwn(before, after, next);
				}
			}),
			{ numRuns: 500 },
		);
	});
});
