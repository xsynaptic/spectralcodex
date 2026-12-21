import type { TransitionBeforeSwapEvent } from 'astro:transitions/client';

import { readStorage, writeStorage } from '@spectralcodex/shared/storage';

import type { AtlasSheetRest } from '#lib/atlas/atlas-layout-factory.ts';
import type { AtlasSheetLines, AtlasSheetReleaseKind } from '#lib/atlas/atlas-sheet-factory.ts';

import {
	atlasPaneMainSelector,
	atlasPaneSelector,
	atlasSheetAttribute,
	atlasSheetFoldProperty,
	atlasSheetGrabbingAttribute,
	atlasSheetHalfLineProperty,
	atlasSheetHalfProperty,
	atlasSheetHandleSelector,
	atlasSheetLoweredLineProperty,
	atlasSheetRest,
	atlasSheetRestStorageKey,
	atlasSheetStartSelector,
} from '#lib/atlas/atlas-constants.ts';
import {
	getPreferredSheetRest,
	getSheetDragLine,
	getSheetEnterRest,
	getSheetFold,
	getSheetReleaseRest,
	getSheetRests,
	getSheetSlide,
	getSheetTranslate,
	hasHashTarget,
	isSheetArrivalAtStart,
} from '#lib/atlas/atlas-sheet-factory.ts';

const sheetMoveDurationMs = { lower: 150, raise: 200 } as const;

export interface SheetDrag {
	move: (offsetPx: number) => void;
	release: (kind: AtlasSheetReleaseKind) => AtlasSheetRest | undefined;
}

// The pane's animations stay the truth for whether it is held, since a swap replaces the pane under a slide
type SheetMotion = { drag: SheetDrag; kind: 'drag' } | { kind: 'slide'; move: Animation };

let motion: SheetMotion | undefined;

function getPane() {
	return document.querySelector<HTMLElement>(atlasPaneSelector) ?? undefined;
}

function readLengthPx(property: string) {
	const length = getComputedStyle(document.documentElement).getPropertyValue(property);

	return Number(length.replace('px', '')) || 0;
}

export function hasHalfRest() {
	const value = getComputedStyle(document.documentElement).getPropertyValue(atlasSheetHalfProperty);

	return value.trim() === '1';
}

export function readSheetRest(): AtlasSheetRest {
	const value = document.documentElement.getAttribute(atlasSheetAttribute);

	if (value === atlasSheetRest.lowered || value === atlasSheetRest.half) return value;

	return atlasSheetRest.raised;
}

function readLines(): AtlasSheetLines {
	return {
		half: readLengthPx(atlasSheetHalfLineProperty),
		lowered: readLengthPx(atlasSheetLoweredLineProperty),
		raised: 0,
	};
}

function writeRest(root: HTMLElement, rest: AtlasSheetRest) {
	if (rest === atlasSheetRest.raised) {
		root.removeAttribute(atlasSheetAttribute);
		return;
	}

	root.setAttribute(atlasSheetAttribute, rest);
}

function readFoldPx() {
	const fold = document.documentElement.style.getPropertyValue(atlasSheetFoldProperty);

	return Number(fold.replace('px', '')) || 0;
}

// Written once per grab or slide and kept while lowered; scrolling the window under it breaks the clip
function writeFoldPx(linePx: number, paneTop: number) {
	const foldPx = getSheetFold({ linePx, paneTop });

	document.documentElement.style.setProperty(atlasSheetFoldProperty, `${String(foldPx)}px`);
}

function hasLocationHashTarget() {
	return hasHashTarget(
		location.hash,
		(id) => document.querySelector(`#${CSS.escape(id)}`) !== null,
	);
}

function releaseFragmentScroll() {
	if (document.readyState === 'complete' || !hasLocationHashTarget()) return;

	const top = window.scrollY;

	window.scrollTo({ behavior: 'instant', top: top > 0 ? top - 1 : top + 1 });
	window.scrollTo({ behavior: 'instant', top });
}

export function setSheet(rest: AtlasSheetRest) {
	const root = document.documentElement;
	const pane = getPane();
	const from = readSheetRest();

	writeRest(root, rest);

	if (rest !== atlasSheetRest.lowered) {
		root.style.removeProperty(atlasSheetFoldProperty);
	} else if (pane && from !== atlasSheetRest.lowered) {
		// Read once the attribute has landed: the margin leaving can clamp the scroll offset at the end of a page
		writeFoldPx(0, pane.offsetTop - window.scrollY);
	}

	pane?.removeAttribute(atlasSheetGrabbingAttribute);
}

function holdSheet(lines: AtlasSheetLines) {
	const pane = getPane();

	if (!pane || pane.getAnimations().length > 0) return;
	if (pane.hasAttribute(atlasSheetGrabbingAttribute)) return pane;

	const from = readSheetRest();

	releaseFragmentScroll();

	if (from !== atlasSheetRest.lowered) writeFoldPx(lines[from], pane.getBoundingClientRect().top);

	pane.toggleAttribute(atlasSheetGrabbingAttribute, true);

	return pane;
}

export function readSheetRests() {
	return getSheetRests(hasHalfRest());
}

export function readPreferredSheetRest() {
	return getPreferredSheetRest({
		hasHalf: hasHalfRest(),
		stored: readStorage('localStorage', atlasSheetRestStorageKey),
	});
}

export function readSheetEnterRest() {
	return getSheetEnterRest(hasHalfRest());
}

export function storeSheetRest(rest: AtlasSheetRest) {
	if (rest === atlasSheetRest.lowered) return;

	writeStorage('localStorage', atlasSheetRestStorageKey, rest);
}

export function isSheetGrabbed() {
	return getPane()?.hasAttribute(atlasSheetGrabbingAttribute) ?? false;
}

export function scrollToSheetStart(
	behavior: ScrollBehavior,
	element = document.querySelector(atlasSheetStartSelector) ??
		document.querySelector(atlasPaneMainSelector),
) {
	if (!element) return;

	const handle = document.querySelector(atlasSheetHandleSelector);
	const startPx = readLengthPx(atlasSheetHalfLineProperty) + (handle?.clientHeight ?? 0);

	window.scrollBy({ behavior, top: element.getBoundingClientRect().top - startPx });
}

function startSheetArrival(navigationType: string) {
	const isAtStart = isSheetArrivalAtStart({
		hasHashTarget: hasLocationHashTarget(),
		navigationType,
		rest: readSheetRest(),
		scrollY: window.scrollY,
	});

	if (isAtStart) scrollToSheetStart('instant');
}

export function prepareSheetArrival(event: TransitionBeforeSwapEvent, isSheet: boolean) {
	const incomingRoot = event.newDocument.documentElement;

	writeRest(incomingRoot, isSheet ? readPreferredSheetRest() : atlasSheetRest.raised);

	document.addEventListener(
		'astro:after-swap',
		() => {
			startSheetArrival(event.navigationType);
		},
		{ once: true },
	);
}

export function startColdSheetArrival() {
	const [entry] = performance.getEntriesByType('navigation');
	const isNavigate = entry instanceof PerformanceNavigationTiming && entry.type === 'navigate';

	startSheetArrival(isNavigate ? 'push' : 'traverse');
}

export function resetSheet() {
	const pane = getPane();

	if (motion?.kind === 'slide') motion.move.cancel();

	motion = undefined;

	if (pane) pane.style.translate = '';

	setSheet(atlasSheetRest.raised);
}

function getMoveKeyframe(from: AtlasSheetRest, to: AtlasSheetRest, lines: AtlasSheetLines) {
	const root = document.documentElement;
	const { clipPx, translatePx } = getSheetSlide({
		foldPx: readFoldPx(),
		from,
		lines,
		scrollMaxY: root.scrollHeight - root.clientHeight,
		scrollY: window.scrollY,
		to,
	});
	const translate = `0 ${String(translatePx)}px`;

	if (clipPx === undefined) return { translate };

	return { clipPath: `inset(${String(clipPx)}px 0 0 0)`, translate };
}

function getMoveDuration(rest: AtlasSheetRest) {
	if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;

	return rest === atlasSheetRest.lowered ? sheetMoveDurationMs.lower : sheetMoveDurationMs.raise;
}

function slidePane(pane: HTMLElement, keyframe: PropertyIndexedKeyframes, rest: AtlasSheetRest) {
	return pane.animate(keyframe, {
		duration: getMoveDuration(rest),
		easing: rest === atlasSheetRest.lowered ? 'ease-in' : 'ease-out',
		fill: 'forwards',
	});
}

function isCurrentSlide(move: Animation) {
	return motion?.kind === 'slide' && motion.move === move;
}

// The height gate can take away the asked rest mid-slide
export async function moveSheet(rest: AtlasSheetRest) {
	const from = readSheetRest();

	if (rest === from && !isSheetGrabbed()) return;

	const lines = readLines();
	const pane = holdSheet(lines);

	if (!pane) return;

	const move = slidePane(pane, getMoveKeyframe(from, rest, lines), rest);

	motion = { kind: 'slide', move };

	try {
		await move.finished;
	} catch {
		return;
	}

	// Only the current slide writes the rest; `resetSheet` may have cancelled it or another replaced it
	if (!isCurrentSlide(move) || !pane.isConnected) return;

	motion = undefined;

	const landedRest = readSheetRests().includes(rest) ? rest : atlasSheetRest.raised;

	// The rest lands while the fill still holds the pane, then the slide lets go in the same task
	setSheet(landedRest);
	pane.style.translate = '';
	move.cancel();
}

function isCurrentDrag(drag: SheetDrag) {
	return motion?.kind === 'drag' && motion.drag === drag;
}

export function grabSheet() {
	const lines = readLines();
	const pane = holdSheet(lines);

	if (!pane) return;

	const from = readSheetRest();
	const rests = readSheetRests();
	let linePx = lines[from];

	const drag: SheetDrag = {
		move(offsetPx) {
			if (!isCurrentDrag(drag)) return;

			linePx = getSheetDragLine({ deltaY: offsetPx, from, lines });
			pane.style.translate = `0 ${String(getSheetTranslate({ from, linePx, lines }))}px`;
		},
		release(kind) {
			if (!isCurrentDrag(drag)) return;

			const rest = getSheetReleaseRest({
				from,
				kind,
				linePx,
				lines,
				preferred: readPreferredSheetRest(),
				rests,
				viewportHeight: window.innerHeight,
			});

			void moveSheet(rest);

			return rest === from ? undefined : rest;
		},
	};

	motion = { drag, kind: 'drag' };

	return drag;
}
