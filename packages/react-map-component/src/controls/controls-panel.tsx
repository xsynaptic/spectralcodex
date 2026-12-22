import type { FC, PropsWithChildren, ReactNode, RefObject } from 'react';

import { useId, useLayoutEffect } from 'react';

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

		panel.style.setProperty('--map-panel-x', `${String(x - parentX + width)}px`);
		panel.style.setProperty('--map-panel-y', `${String(y - parentY + height / 2)}px`);
	}, [openerRef, panelRef]);
}

export const ControlPanel: FC<
	PropsWithChildren<{
		header?: ReactNode;
		id: string;
		openerRef: RefObject<HTMLButtonElement | null>;
		ref: RefObject<HTMLDivElement | null>;
		title: string;
	}>
> = function ControlPanel({ children, header, id, openerRef, ref, title }) {
	const titleId = useId();

	usePanelPlacement(ref, openerRef);

	return (
		<div
			aria-labelledby={titleId}
			className="maplibregl-popup maplibregl-popup-anchor-left map-control-panel"
			id={id}
			ref={ref}
			role="group"
		>
			<div className="maplibregl-popup-tip"></div>
			<div className="maplibregl-popup-content">
				<div className="map-control-header">
					<span className="map-control-title" id={titleId}>
						{title}
					</span>
					{header}
				</div>
				<div className="map-control-body">{children}</div>
			</div>
		</div>
	);
};
