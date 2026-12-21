import type { ComponentPropsWithRef, FC, ReactNode } from 'react';

import { getActiveAttribute } from '#lib/active-attribute.ts';
import { MapControlIcon } from '#lib/icons.tsx';

interface ControlButtonProps extends Pick<
	ComponentPropsWithRef<'button'>,
	'aria-controls' | 'aria-expanded' | 'disabled' | 'onClick' | 'ref'
> {
	className: string;
	icon: ReactNode;
	isIndicatorActive?: boolean;
	label: string;
	viewBox?: string;
}

export const ControlButton: FC<ControlButtonProps> = function ControlButton({
	className,
	icon,
	isIndicatorActive,
	label,
	viewBox,
	...buttonProps
}) {
	return (
		<button
			{...buttonProps}
			aria-label={label}
			className={`map-ctrl-button ${className}`}
			title={label}
			type="button"
		>
			<MapControlIcon viewBox={viewBox}>{icon}</MapControlIcon>
			{isIndicatorActive === undefined ? undefined : (
				<span className="map-ctrl-indicator" {...getActiveAttribute(isIndicatorActive)}></span>
			)}
		</button>
	);
};
