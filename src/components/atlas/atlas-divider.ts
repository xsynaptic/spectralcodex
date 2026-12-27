import { mapSyncEventName } from '@spectralcodex/react-map-component/constants';

import { atlasPaneSizeProperty } from '#lib/atlas/atlas-constants.ts';
import { getPaneWidthForKey, getPaneWidthRange } from '#lib/atlas/atlas-pane-factory.ts';
import { getPaneLimits, getPaneWidth, requestPaneWidth } from '#lib/atlas/atlas-pane.ts';
import { hasModifierKey } from '#lib/utils/keyboard.ts';

interface DividerDrag {
	pointerId: number;
	width?: number;
}

class AtlasDivider extends HTMLElement {
	#abortController: AbortController | undefined;
	#drag: DividerDrag | undefined;
	#handle: HTMLElement | undefined;

	connectedCallback() {
		if (!this.isConnected) return;

		const handle = this.querySelector<HTMLElement>('[role="separator"]');

		if (!handle) return;

		this.#handle = handle;
		handle.tabIndex = 0;

		this.#abortController = new AbortController();

		const { signal } = this.#abortController;

		handle.addEventListener('pointerdown', this.#handlePointerDown, { signal });
		handle.addEventListener('pointermove', this.#handlePointerMove, { signal });
		handle.addEventListener('pointerup', this.#handlePointerEnd, { signal });
		handle.addEventListener('pointercancel', this.#handlePointerEnd, { signal });
		handle.addEventListener('keydown', this.#handleKeyDown, { signal });
		window.addEventListener('resize', this.#updateValue, { signal });
		document.addEventListener(mapSyncEventName, this.#updateValue, { signal });

		this.#updateValue();
	}

	disconnectedCallback() {
		this.#abortController?.abort();
		this.#abortController = undefined;
	}

	#handleKeyDown = (event: KeyboardEvent) => {
		if (hasModifierKey(event)) return;

		const width = getPaneWidthForKey(event.key, getPaneWidth(), getPaneLimits());

		if (width === undefined) return;

		event.preventDefault();
		this.#setPaneWidth(width);
	};

	#handlePointerDown = (event: PointerEvent) => {
		if (this.#drag || event.button !== 0 || !this.#handle) return;

		event.preventDefault();
		this.#handle.setPointerCapture(event.pointerId);
		this.#drag = { pointerId: event.pointerId };
		this.#handle.dataset.dragging = '';
		this.#handle.focus();
	};

	#handlePointerEnd = (event: PointerEvent) => {
		const drag = this.#drag;

		if (event.pointerId !== drag?.pointerId || !this.#handle) return;

		this.#drag = undefined;
		this.#handle.releasePointerCapture(event.pointerId);
		delete this.#handle.dataset.dragging;
		this.style.removeProperty(atlasPaneSizeProperty);

		if (event.type !== 'pointerup' || drag.width === undefined) return;

		this.#setPaneWidth(drag.width);
	};

	#handlePointerMove = (event: PointerEvent) => {
		const drag = this.#drag;

		if (event.pointerId !== drag?.pointerId) return;

		drag.width = Math.round(document.documentElement.clientWidth - event.clientX);
		this.style.setProperty(atlasPaneSizeProperty, `${String(drag.width)}px`);
	};

	#setPaneWidth(width: number) {
		requestPaneWidth(width);
		this.#updateValue();
	}

	#updateValue = () => {
		const { max, min } = getPaneWidthRange(getPaneLimits());

		this.#handle?.setAttribute('aria-valuemin', String(Math.round(min)));
		this.#handle?.setAttribute('aria-valuemax', String(Math.round(max)));
		this.#handle?.setAttribute('aria-valuenow', String(Math.round(getPaneWidth())));
	};
}

if (!customElements.get('atlas-divider')) {
	customElements.define('atlas-divider', AtlasDivider);
}

declare global {
	interface HTMLElementTagNameMap {
		'atlas-divider': AtlasDivider;
	}
}
