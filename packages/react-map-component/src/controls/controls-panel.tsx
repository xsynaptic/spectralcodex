import type { FC, PropsWithChildren, RefObject } from 'react';

import { useLayoutEffect } from 'react';

const panelOffsetPx = 8;

function usePanelPlacement(
	panelRef: RefObject<HTMLDivElement | null>,
	openerRef: RefObject<HTMLButtonElement | null>,
) {
	useLayoutEffect(() => {
		const panel = panelRef.current;
		const parent = panel?.offsetParent;
		const opener = openerRef.current;

		if (!panel || !parent || !opener) return;

		const { x: parentX, y: parentY } = parent.getBoundingClientRect();
		const { height, width, x, y } = opener.getBoundingClientRect();

		panel.style.setProperty('--map-panel-x', `${String(x - parentX + width + panelOffsetPx)}px`);
		panel.style.setProperty('--map-panel-y', `${String(y - parentY + height / 2)}px`);
	}, [openerRef, panelRef]);
}

export const ControlPanel: FC<
	PropsWithChildren<{
		className: string;
		id: string;
		openerRef: RefObject<HTMLButtonElement | null>;
		ref: RefObject<HTMLDivElement | null>;
	}>
> = function ControlPanel({ children, className, id, openerRef, ref }) {
	usePanelPlacement(ref, openerRef);

	return (
		<div
			className={`maplibregl-popup maplibregl-popup-anchor-left map-control-panel ${className}`}
			id={id}
			ref={ref}
		>
			<div className="maplibregl-popup-tip"></div>
			<div className="maplibregl-popup-content">{children}</div>
		</div>
	);
};
