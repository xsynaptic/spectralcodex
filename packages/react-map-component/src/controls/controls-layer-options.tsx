import type { FC, ReactNode } from 'react';

export const LayerChoice: FC<{
	icon?: ReactNode;
	isPartial?: boolean;
	isSelected: boolean;
	label: string;
	onChoose: () => void;
	tooltip?: string | undefined;
}> = function LayerChoice({ icon, isPartial = false, isSelected, label, onChoose, tooltip }) {
	return (
		<button
			aria-label={icon ? label : undefined}
			aria-pressed={isSelected}
			className="map-layer-choice"
			data-partial={isPartial ? '' : undefined}
			onClick={onChoose}
			title={icon ? label : tooltip}
			type="button"
		>
			{icon ? (
				<svg aria-hidden="true" className="map-layer-choice-icon" viewBox="0 0 24 24">
					{icon}
				</svg>
			) : (
				label
			)}
		</button>
	);
};

export const LayerOpacity: FC<{ onChange: (opacity: number) => void; opacity: number }> =
	function LayerOpacity({ onChange, opacity }) {
		return (
			<label className="map-layer-opacity">
				Opacity
				<input
					max={1}
					min={0}
					onChange={(event) => {
						onChange(event.currentTarget.valueAsNumber);
					}}
					step={0.05}
					type="range"
					value={opacity}
				/>
			</label>
		);
	};
