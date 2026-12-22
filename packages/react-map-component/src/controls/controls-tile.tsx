import type { CSSProperties, FC, PropsWithChildren } from 'react';

export const ControlTile: FC<
	PropsWithChildren<{
		ariaLabel?: string;
		className?: string;
		isHeld?: boolean;
		isPressed: boolean;
		label: string;
		onPress: () => void;
		style?: CSSProperties;
		tooltip?: string;
	}>
> = function ControlTile({
	ariaLabel,
	children,
	className,
	isHeld = false,
	isPressed,
	label,
	onPress,
	style,
	tooltip,
}) {
	return (
		<button
			aria-label={ariaLabel}
			aria-pressed={isPressed}
			className={className ? `map-control-tile ${className}` : 'map-control-tile'}
			data-held={isHeld ? '' : undefined}
			onClick={onPress}
			style={style}
			title={tooltip}
			type="button"
		>
			<span className="map-control-tile-label" data-label={label}>
				{label}
			</span>
			{children}
		</button>
	);
};
