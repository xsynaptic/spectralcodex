import { useLayoutEffect, useRef } from 'react';

function getScrollOffset({
	end,
	shown,
	size,
	start,
}: {
	end: number;
	shown: number;
	size: number;
	start: number;
}) {
	if (start < shown) return start;

	return end > shown + size ? end - size : shown;
}

export function useShownTileInView(shownKey: string) {
	const ref = useRef<HTMLDivElement>(null);

	useLayoutEffect(() => {
		const list = ref.current;
		const tile = list?.querySelector<HTMLElement>('[aria-pressed="true"], [data-held]');

		if (!list || !tile) return;

		const left = tile.offsetLeft - list.offsetLeft;
		const top = tile.offsetTop - list.offsetTop;

		list.scrollTo({
			left: getScrollOffset({
				end: left + tile.offsetWidth,
				shown: list.scrollLeft,
				size: list.clientWidth,
				start: left,
			}),
			top: getScrollOffset({
				end: top + tile.offsetHeight,
				shown: list.scrollTop,
				size: list.clientHeight,
				start: top,
			}),
		});
	}, [shownKey]);

	return ref;
}
