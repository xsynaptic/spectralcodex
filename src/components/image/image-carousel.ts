// Carousel slider element; this requires a container and some navigation buttons to work properly
class ImageCarousel extends HTMLElement {
	#abortController: AbortController | undefined;
	#currentIndex = 0;
	#liveRegion: HTMLElement | undefined;
	#pendingLeft: number | undefined;

	connectedCallback() {
		if (!this.isConnected) return;

		if (!this.#liveRegion) this.#injectAria();

		this.#abortController = new AbortController();

		const { signal } = this.#abortController;

		this.addEventListener('click', this.#handleClick, { signal });
		this.#getContainer()?.addEventListener('scrollend', this.#handleScrollEnd, {
			passive: true,
			signal,
		});
	}

	disconnectedCallback() {
		this.#abortController?.abort();
		this.#abortController = undefined;
		this.#pendingLeft = undefined;
	}

	#announce(index: number) {
		const slides = this.#getSlides();
		const slide = slides[index];

		if (!slide || !this.#liveRegion) return;

		this.#currentIndex = index;

		const label = this.#getSlideLabel(index, slides.length);
		// eslint-disable-next-line unicorn/prefer-dom-node-text-content -- caption parts are flex items; textContent runs their words together
		const caption = (slide.querySelector('figcaption')?.innerText ?? '')
			.replaceAll(/\s+/g, ' ')
			.trim();

		this.#liveRegion.textContent = caption ? `${label}: ${caption}` : label;
	}

	#getContainer() {
		return this.querySelector<HTMLElement>('.carousel-container');
	}

	#getSlideLabel(index: number, total: number) {
		return (this.dataset.slideLabel ?? '{current} / {total}')
			.replace('{current}', () => String(index + 1))
			.replace('{total}', () => String(total));
	}

	#getSlides() {
		return [
			...this.querySelectorAll<HTMLElement>(
				':scope .carousel-container:not(.carousel-container *) > *',
			),
		];
	}

	#handleClick = (event: Event) => {
		const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-carousel-nav]');

		if (!button) return;

		const container = this.#getContainer();

		if (!container) return;

		const left = getScrollTarget({
			container,
			fromLeft: this.#pendingLeft ?? container.scrollLeft,
			isForward: button.dataset.carouselNav === 'next',
		});
		const isReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

		container.scrollTo({ behavior: isReducedMotion ? 'instant' : 'smooth', left });

		if ('onscrollend' in window) {
			this.#pendingLeft = left;
			return;
		}

		// Without scrollend only button presses can announce
		if (container.clientWidth > 0) this.#announce(Math.round(left / container.clientWidth));
	};

	// Covers swipes and keyboard scrolling as well as the buttons
	#handleScrollEnd = (event: Event) => {
		this.#pendingLeft = undefined;

		const container = event.currentTarget;

		if (!(container instanceof HTMLElement) || container.clientWidth === 0) return;

		const index = Math.round(container.scrollLeft / container.clientWidth);

		if (index === this.#currentIndex) return;

		this.#announce(index);
	};

	#injectAria() {
		const slides = this.#getSlides();

		for (const [index, slide] of slides.entries()) {
			slide.setAttribute('role', 'group');
			slide.setAttribute('aria-roledescription', this.dataset.slideRoledescription ?? 'slide');
			slide.setAttribute('aria-label', this.#getSlideLabel(index, slides.length));
		}

		this.#liveRegion = document.createElement('div');
		this.#liveRegion.className = 'sr-only';
		this.#liveRegion.setAttribute('aria-live', 'polite');
		this.append(this.#liveRegion);
	}
}

function getScrollTarget({
	container,
	fromLeft,
	isForward,
}: {
	container: HTMLElement;
	fromLeft: number;
	isForward: boolean;
}): number {
	const itemWidth = container.querySelector('.carousel-item')?.clientWidth ?? container.clientWidth;
	const maxScroll = container.scrollWidth - container.clientWidth;

	if (isForward) {
		return fromLeft > maxScroll - itemWidth / 2 ? 0 : fromLeft + itemWidth;
	}

	return fromLeft < itemWidth / 2 ? maxScroll : fromLeft - itemWidth;
}

if (!customElements.get('image-carousel')) {
	customElements.define('image-carousel', ImageCarousel);
}

export {};

declare global {
	interface HTMLElementTagNameMap {
		'image-carousel': ImageCarousel;
	}
}
