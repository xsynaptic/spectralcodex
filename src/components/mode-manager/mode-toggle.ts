import { modeAttribute, modeChangedEventName } from '@spectralcodex/shared/constants';

import type { ModeChangedEvent, ModeSystemType } from '#components/mode-manager/mode-types.ts';

import { setSendEventAttributes } from '#lib/analytics/analytics-events.ts';

class ModeToggle extends HTMLElement {
	#abortController: AbortController | undefined;
	#lastClickTime = 0;

	connectedCallback() {
		if (!this.isConnected) return;

		this.#abortController = new AbortController();

		const { signal } = this.#abortController;

		this.addEventListener('click', this.#handleClick, { signal });
		document.addEventListener(modeChangedEventName, this.#handleModeChanged, { signal });

		// The manager may have announced its mode before this listener was added
		this.#updateLabel(document.documentElement.getAttribute(modeAttribute));
	}

	disconnectedCallback() {
		this.#abortController?.abort();
		this.#abortController = undefined;
	}

	#handleClick = () => {
		const now = Date.now();

		if (now - this.#lastClickTime < 500) return;

		this.#lastClickTime = now;

		document
			.querySelector('mode-manager')
			?.setMode(getOppositeMode(document.documentElement.getAttribute(modeAttribute)));
	};

	#handleModeChanged = (event: Event) => {
		this.#updateLabel((event as ModeChangedEvent).detail.resolvedMode);
	};

	#updateLabel(resolvedMode: null | string) {
		const nextMode = getOppositeMode(resolvedMode);
		const label = nextMode === 'dark' ? this.dataset.labelDark : this.dataset.labelLight;

		if (!label) return;

		const button = this.querySelector('button');

		if (!button) return;

		button.setAttribute('aria-label', label);
		button.title = label;
		setSendEventAttributes(button, 'mode-toggle', { mode: nextMode });
	}
}

function getOppositeMode(resolvedMode: null | string): ModeSystemType {
	return resolvedMode === 'dark' ? 'light' : 'dark';
}

if (!customElements.get('mode-toggle')) {
	customElements.define('mode-toggle', ModeToggle);
}

declare global {
	interface HTMLElementTagNameMap {
		'mode-toggle': ModeToggle;
	}
}
