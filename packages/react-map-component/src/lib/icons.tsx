import type { FC, PropsWithChildren } from 'react';

import { phosphorIcons, phosphorIconViewBox } from '@spectralcodex/shared/icons';

export const MapIconFrame: FC<PropsWithChildren<{ className: string }>> = function MapIconFrame({
	children,
	className,
}) {
	return (
		<svg
			aria-hidden="true"
			className={className}
			fill="currentColor"
			viewBox={phosphorIconViewBox}
			xmlns="http://www.w3.org/2000/svg"
		>
			{children}
		</svg>
	);
};

export const MapControlIcon: FC<PropsWithChildren> = function MapControlIcon({ children }) {
	return (
		<span className="map-ctrl-icon-frame">
			<MapIconFrame className="map-ctrl-icon">{children}</MapIconFrame>
		</span>
	);
};

export const MapIconClose: FC = function MapIconClose() {
	return <path d={phosphorIcons['x-bold']} />;
};

export const MapIconCopy: FC = function MapIconCopy() {
	return <path d={phosphorIcons['copy-bold']} />;
};

export const MapIconEnter: FC = function MapIconEnter() {
	return <path d={phosphorIcons['globe-simple-bold']} />;
};

export const MapIconExpand: FC = function MapIconExpand() {
	return <path d={phosphorIcons['caret-double-right-bold']} />;
};

export const MapIconEye: FC = function MapIconEye() {
	return <path d={phosphorIcons['eye-bold']} />;
};

export const MapIconEyeOff: FC = function MapIconEyeOff() {
	return <path d={phosphorIcons['eye-slash-bold']} />;
};

export const MapIconFilters: FC = function MapIconFilters() {
	return <path d={phosphorIcons['funnel-bold']} />;
};

export const MapIconLayers: FC = function MapIconLayers() {
	return <path d={phosphorIcons['stack-bold']} />;
};

export const MapIconMore: FC = function MapIconMore() {
	return <path d={phosphorIcons['arrow-circle-right-bold']} />;
};

export const MapIconRating: FC = function MapIconRating() {
	return <path d={phosphorIcons['star-fill']} />;
};

export const MapIconSearch: FC = function MapIconSearch() {
	return <path d={phosphorIcons['magnifying-glass-bold']} />;
};

export const MapIconWarning: FC = function MapIconWarning() {
	return <path d={phosphorIcons['warning-bold']} />;
};
