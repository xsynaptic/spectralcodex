import type { CSSProperties, FC } from 'react';

interface SliderStyle extends CSSProperties {
	'--map-slider-value': string;
}

export const ControlSlider: FC<{
	isDisabled: boolean;
	label: string;
	onChange: (value: number) => void;
	value: number;
}> = function ControlSlider({ isDisabled, label, onChange, value }) {
	const style: SliderStyle = { '--map-slider-value': `${String(value * 100)}%` };

	return (
		<input
			aria-label={label}
			className="map-control-slider"
			disabled={isDisabled}
			max={1}
			min={0}
			onChange={(event) => {
				onChange(event.currentTarget.valueAsNumber);
			}}
			step={0.05}
			style={style}
			type="range"
			value={value}
		/>
	);
};

export const ControlSwitch: FC<{
	isOn: boolean;
	label: string;
	onToggle: () => void;
}> = function ControlSwitch({ isOn, label, onToggle }) {
	return (
		<button
			aria-checked={isOn}
			aria-label={label}
			className="map-control-switch"
			onClick={onToggle}
			role="switch"
			type="button"
		></button>
	);
};
