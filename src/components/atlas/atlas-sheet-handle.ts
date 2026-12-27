import { trackMap } from '@spectralcodex/react-map-component/track';

import type { AtlasSheetRest } from '#lib/atlas/atlas-layout-factory.ts';
import type { SheetDrag } from '#lib/atlas/atlas-sheet.ts';

import { atlasSheetAttribute, atlasSheetRest } from '#lib/atlas/atlas-constants.ts';
import { getSheetStepRest, getSheetTapRest } from '#lib/atlas/atlas-sheet-factory.ts';
import {
	grabSheet,
	isSheetGrabbed,
	moveSheet,
	readPreferredSheetRest,
	readSheetRest,
	readSheetRests,
	storeSheetRest,
} from '#lib/atlas/atlas-sheet.ts';
import { hasModifierKey } from '#lib/utils/keyboard.ts';

const tapTolerancePx = 4;

const stepDirections: Record<string, 'down' | 'up'> = { ArrowDown: 'down', ArrowUp: 'up' };

function commitRest(rest: AtlasSheetRest) {
	trackMap({ data: { rest }, name: 'map-sheet-toggle' });
	storeSheetRest(rest);
}

function getReleaseKind(eventType: string, isDragged: boolean) {
	if (eventType !== 'pointerup') return 'cancel';

	return isDragged ? 'drag' : 'tap';
}

function getTapRest() {
	return getSheetTapRest({ from: readSheetRest(), preferred: readPreferredSheetRest() });
}

interface SheetPress {
	drag: SheetDrag;
	fromX: number;
	fromY: number;
	isDragged: boolean;
	pointerId: number;
}

class AtlasSheetHandle extends HTMLElement {
	#abortController: AbortController | undefined;
	#press: SheetPress | undefined;

	connectedCallback() {
		if (!this.isConnected) return;

		const button = this.querySelector('button');

		if (!button) return;

		this.#abortController = new AbortController();

		const { signal } = this.#abortController;

		const stuckObserver = new IntersectionObserver(
			([entry]) => {
				if (!entry || isSheetGrabbed() || readSheetRest() !== atlasSheetRest.raised) return;

				this.toggleAttribute('data-stuck', entry.intersectionRatio < 1);
			},
			{ threshold: 1 },
		);

		const updateButton = () => {
			const isLowered = readSheetRest() === atlasSheetRest.lowered;
			const label = isLowered ? this.dataset.labelRaise : this.dataset.labelLower;

			button.setAttribute('aria-expanded', String(!isLowered));

			if (label) button.setAttribute('aria-label', label);
		};

		const stateObserver = new MutationObserver(updateButton);

		stuckObserver.observe(this);
		stateObserver.observe(document.documentElement, { attributeFilter: [atlasSheetAttribute] });
		signal.addEventListener('abort', () => {
			stuckObserver.disconnect();
			stateObserver.disconnect();
		});

		updateButton();

		document.addEventListener('dragstart', this.#handleDragStart, { signal });
		button.addEventListener('click', this.#handleClick, { signal });
		button.addEventListener('keydown', this.#handleKeyDown, { signal });
		button.addEventListener('pointercancel', this.#handlePointerEnd, { signal });
		button.addEventListener('pointerdown', this.#handlePointerDown, { signal });
		button.addEventListener('pointermove', this.#handlePointerMove, { signal });
		button.addEventListener('pointerup', this.#handlePointerEnd, { signal });
	}

	disconnectedCallback() {
		this.#abortController?.abort();
		this.#abortController = undefined;
	}

	#handleClick = (event: MouseEvent) => {
		const isKeyboard = event.detail === 0;

		if (isKeyboard) this.#moveTo(getTapRest());
	};

	// Chromium hit-tests a moving press again and drags the link now under it, which cancels the pointer
	#handleDragStart = (event: DragEvent) => {
		if (this.#press) event.preventDefault();
	};

	#handleKeyDown = (event: KeyboardEvent) => {
		if (hasModifierKey(event)) return;

		const direction = stepDirections[event.key];

		if (!direction) return;

		event.preventDefault();
		this.#moveTo(getSheetStepRest({ direction, from: readSheetRest(), rests: readSheetRests() }));
	};

	#handlePointerDown = (event: PointerEvent) => {
		if (this.#press || event.button !== 0) return;
		if (!(event.currentTarget instanceof Element)) return;

		const drag = grabSheet();

		if (!drag) return;

		this.#press = {
			drag,
			fromX: event.clientX,
			fromY: event.clientY,
			isDragged: false,
			pointerId: event.pointerId,
		};

		event.currentTarget.setPointerCapture(event.pointerId);
	};

	#handlePointerEnd = (event: PointerEvent) => {
		const press = this.#press;

		if (event.pointerId !== press?.pointerId) return;

		this.#press = undefined;

		const rest = press.drag.release(getReleaseKind(event.type, press.isDragged));

		if (rest) commitRest(rest);
	};

	#handlePointerMove = (event: PointerEvent) => {
		const press = this.#press;

		if (event.pointerId !== press?.pointerId) return;

		const pointerPx = Math.hypot(event.clientX - press.fromX, event.clientY - press.fromY);

		if (pointerPx > tapTolerancePx) press.isDragged = true;

		press.drag.move(event.clientY - press.fromY);
	};

	#moveTo(rest: AtlasSheetRest) {
		if (isSheetGrabbed() || rest === readSheetRest()) return;

		commitRest(rest);

		void moveSheet(rest);
	}
}

if (!customElements.get('atlas-sheet-handle')) {
	customElements.define('atlas-sheet-handle', AtlasSheetHandle);
}

declare global {
	interface HTMLElementTagNameMap {
		'atlas-sheet-handle': AtlasSheetHandle;
	}
}
