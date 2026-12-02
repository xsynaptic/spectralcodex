import { mapSyncEventName } from '@spectralcodex/react-map-component/constants';

import { atlasPaneSizeProperty } from '#lib/atlas/atlas-constants.ts';
import { getPaneWidthForKey, getPaneWidthRange } from '#lib/atlas/atlas-pane-factory.ts';
import { getPaneLimits, getPaneWidth, requestPaneWidth } from '#lib/atlas/atlas-pane.ts';

interface DividerDrag {
	pointerId: number;
	width?: number;
}

class AtlasDivider extends HTMLElement {
	#drag: DividerDrag | undefined;
	#handle: HTMLElement | undefined;

	connectedCallback() {
		this.#handle = this.querySelector<HTMLElement>('[role="separator"]') ?? undefined;

		if (this.#handle) this.#handle.tabIndex = 0;

		this.#handle?.addEventListener('pointerdown', this.#handlePointerDown);
		this.#handle?.addEventListener('pointermove', this.#handlePointerMove);
		this.#handle?.addEventListener('pointerup', this.#handlePointerUp);
		this.#handle?.addEventListener('pointercancel', this.#handlePointerUp);
		this.#handle?.addEventListener('keydown', this.#handleKeyDown);
		window.addEventListener('resize', this.#updateValue);
		document.addEventListener(mapSyncEventName, this.#updateValue);

		this.#updateValue();
	}

	disconnectedCallback() {
		this.#handle?.removeEventListener('pointerdown', this.#handlePointerDown);
		this.#handle?.removeEventListener('pointermove', this.#handlePointerMove);
		this.#handle?.removeEventListener('pointerup', this.#handlePointerUp);
		this.#handle?.removeEventListener('pointercancel', this.#handlePointerUp);
		this.#handle?.removeEventListener('keydown', this.#handleKeyDown);
		window.removeEventListener('resize', this.#updateValue);
		document.removeEventListener(mapSyncEventName, this.#updateValue);
	}

	#handleKeyDown = (event: KeyboardEvent) => {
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

	#handlePointerMove = (event: PointerEvent) => {
		const drag = this.#drag;

		if (event.pointerId !== drag?.pointerId) return;

		drag.width = Math.round(document.documentElement.clientWidth - event.clientX);
		this.style.setProperty(atlasPaneSizeProperty, `${String(drag.width)}px`);
	};

	#handlePointerUp = (event: PointerEvent) => {
		const drag = this.#drag;

		if (event.pointerId !== drag?.pointerId || !this.#handle) return;

		this.#drag = undefined;
		this.#handle.releasePointerCapture(event.pointerId);
		delete this.#handle.dataset.dragging;
		this.style.removeProperty(atlasPaneSizeProperty);

		if (drag.width === undefined) return;

		this.#setPaneWidth(drag.width);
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
