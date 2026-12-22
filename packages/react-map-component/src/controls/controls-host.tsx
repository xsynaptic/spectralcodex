import type { FC, ReactNode } from 'react';
import type { ControlPosition } from 'react-map-gl/maplibre';

import type { MapHostControlName, MapMessages } from '#lib/types.ts';

import { ControlButton } from '#controls/controls-button.tsx';
import { CustomControlPortal } from '#controls/controls-custom.tsx';
import { useMapConfig } from '#lib/config.tsx';
import { getHostControlClassName } from '#lib/constants.ts';
import { MapIconClose, MapIconEnter, MapIconExpand } from '#lib/icons.tsx';
import { useTrackMap } from '#lib/track-hook.ts';

interface HostControlSpec {
	icon: ReactNode;
	labelKey: keyof MapMessages;
}

const hostControls = {
	enter: { icon: <MapIconEnter />, labelKey: 'enterAriaLabel' },
	exit: { icon: <MapIconClose />, labelKey: 'exitAriaLabel' },
	expand: { icon: <MapIconExpand />, labelKey: 'expandAriaLabel' },
} as const satisfies Record<MapHostControlName, HostControlSpec>;

export const HostControlButton: FC<{ name: MapHostControlName }> = function HostControlButton({
	name,
}) {
	const { host, messages } = useMapConfig();
	const trackMap = useTrackMap();

	const { icon, labelKey } = hostControls[name];

	return (
		<ControlButton
			className={getHostControlClassName(name)}
			icon={icon}
			label={messages[labelKey]}
			onClick={() => {
				host.send(name);
				trackMap({ name: `map-${name}` });
			}}
		/>
	);
};

export const HostControl: FC<{ name: MapHostControlName; position: ControlPosition }> =
	function HostControl({ name, position }) {
		return (
			<CustomControlPortal position={position}>
				<HostControlButton name={name} />
			</CustomControlPortal>
		);
	};
