import type { ReactElement } from 'react';
import type { ControlPosition, IControl } from 'react-map-gl/maplibre';

import { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useControl, useMap } from 'react-map-gl/maplibre';

class CustomControl implements IControl {
	#container = document.createElement('div');

	constructor(isGroup: boolean) {
		this.#container.classList.add('maplibregl-ctrl');
		this.#container.classList.toggle('maplibregl-ctrl-group', isGroup);
	}

	getElement() {
		return this.#container;
	}

	onAdd() {
		return this.#container;
	}

	onRemove() {
		this.#container.remove();
	}
}

export function CustomControlPortal({
	children,
	isGroup = true,
	position,
}: {
	children: ReactElement;
	isGroup?: boolean;
	position: ControlPosition;
}) {
	const customControl = useControl(() => new CustomControl(isGroup), { position });

	return createPortal(children, customControl.getElement());
}

// MapLibre has no top-center control slot
export function TopCenterControlPortal({ children }: { children: ReactElement }) {
	const { current: map } = useMap();
	const [slot] = useState(() => document.createElement('div'));

	useLayoutEffect(() => {
		const topLeft = map?.getContainer().querySelector('.maplibregl-ctrl-top-left');

		if (!topLeft) return;

		topLeft.after(slot);

		return () => {
			slot.remove();
		};
	}, [map, slot]);

	return createPortal(children, slot);
}
