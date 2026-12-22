import type { FC, PropsWithChildren } from 'react';

import { ControlSlider, ControlSwitch } from '#controls/controls-inputs.tsx';

export const LayersSection: FC<
	PropsWithChildren<{
		isOn: boolean;
		label: string;
		onOpacityChange: (opacity: number) => void;
		onToggle: () => void;
		opacity: number;
	}>
> = function LayersSection({ children, isOn, label, onOpacityChange, onToggle, opacity }) {
	return (
		<div className="map-layers-section">
			<div className="map-layers-heading">
				<span className="map-control-label">{label}</span>
				<ControlSlider
					isDisabled={!isOn}
					label={`${label} opacity`}
					onChange={onOpacityChange}
					value={opacity}
				/>
				<ControlSwitch isOn={isOn} label={label} onToggle={onToggle} />
			</div>
			{children}
		</div>
	);
};
