import { writeClipboard } from '@spectralcodex/shared/clipboard';

const copiedDurationMs = 2000;

class CopyCoordinates extends HTMLElement {
	#abortController: AbortController | undefined;
	#resetTimeout: ReturnType<typeof setTimeout> | undefined;

	connectedCallback() {
		if (!this.isConnected) return;

		const button = this.querySelector<HTMLButtonElement>('[data-copy-button]');

		if (!button || !('clipboard' in navigator)) return;

		this.#abortController = new AbortController();
		button.addEventListener('click', this.#handleClick, { signal: this.#abortController.signal });
		button.disabled = false;
	}

	disconnectedCallback() {
		this.#abortController?.abort();
		this.#abortController = undefined;
		clearTimeout(this.#resetTimeout);
		this.#setCopied(false);
	}

	#copy() {
		const value = this.querySelector('[data-copy-value]')?.textContent.trim();

		if (!value) return;

		void writeClipboard(value, () => {
			if (!this.isConnected) return;

			this.#setCopied(true);

			clearTimeout(this.#resetTimeout);
			this.#resetTimeout = setTimeout(() => {
				this.#setCopied(false);
			}, copiedDurationMs);
		});
	}

	#handleClick = () => {
		this.#copy();
	};

	#setCopied(isCopied: boolean) {
		const icon = this.querySelector<HTMLElement>('[data-copy-icon]');
		const iconDone = this.querySelector<HTMLElement>('[data-copy-icon-done]');
		const status = this.querySelector<HTMLElement>('[data-copy-status]');

		if (icon) icon.hidden = isCopied;
		if (iconDone) iconDone.hidden = !isCopied;

		if (status) status.textContent = isCopied ? (status.dataset.copyMessage ?? '') : '';
	}
}

if (!customElements.get('copy-coordinates')) {
	customElements.define('copy-coordinates', CopyCoordinates);
}

declare global {
	interface HTMLElementTagNameMap {
		'copy-coordinates': CopyCoordinates;
	}
}
