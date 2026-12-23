import type { FC, PropsWithChildren, ReactNode, RefObject } from 'react';
import type { ControlPosition } from 'react-map-gl/maplibre';

import { useId, useLayoutEffect } from 'react';

import type { MapOverlay } from '#store/store-factory.ts';

import { ControlButton } from '#controls/controls-button.tsx';
import { CustomControlPortal } from '#controls/controls-custom.tsx';
import { useOverlay } from '#controls/controls-overlay.ts';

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

const ControlPanel: FC<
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

export const PanelControl: FC<
	PropsWithChildren<{
		className: string;
		header?: ReactNode;
		icon: ReactNode;
		isActive: boolean;
		isClosedFromOutside?: boolean;
		isDisabled?: boolean;
		label: string;
		onOpen?: () => void;
		overlay: MapOverlay;
		position: ControlPosition;
		title: string;
	}>
> = function PanelControl({
	children,
	className,
	header,
	icon,
	isActive,
	isClosedFromOutside = true,
	isDisabled = false,
	label,
	onOpen,
	overlay,
	position,
	title,
}) {
	const panelId = useId();
	const { close, isOpen, open, openerRef, overlayRef } = useOverlay(overlay, {
		isClosedFromOutside,
	});

	return (
		<>
			<CustomControlPortal position={position}>
				<ControlButton
					aria-controls={panelId}
					aria-expanded={isOpen}
					className={className}
					disabled={isDisabled}
					icon={icon}
					isIndicatorActive={isActive}
					label={label}
					onClick={(event) => {
						if (isOpen) {
							close(event.detail === 0 ? 'keyboard' : 'pointer');
							return;
						}

						onOpen?.();
						open();
					}}
					ref={openerRef}
				/>
			</CustomControlPortal>
			{isOpen ? (
				<ControlPanel
					header={header}
					id={panelId}
					openerRef={openerRef}
					ref={overlayRef}
					title={title}
				>
					{children}
				</ControlPanel>
			) : undefined}
		</>
	);
};
