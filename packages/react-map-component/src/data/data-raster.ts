import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';

import { fetchMapJson } from '#data/data-query.ts';

export interface RasterLayer {
	attribution: string;
	centerUrl: string;
	id: string;
	label: string;
	maxZoom: number;
	minZoom: number;
	tileUrl: string;
	tooltip: string;
	years: Array<{ isPartial: boolean; label: string; year: number }>;
}

export interface RasterPhoto {
	id: string;
	note: string;
	year: number;
}

export function fillRasterYear(url: string, year: number) {
	return url.replace('{year}', () => String(year));
}

export function useRasterLayers(
	url: string,
	{ bounds, isEnabled }: { bounds: string; isEnabled: boolean },
) {
	const lookupUrl = `${url}?${new URLSearchParams({ bounds }).toString()}`;

	return useQuery({
		placeholderData: keepPreviousData,
		queryFn: isEnabled && bounds ? () => fetchMapJson<Array<RasterLayer>>(lookupUrl) : skipToken,
		queryKey: ['raster-layers', lookupUrl],
		retry: false,
	});
}

export function useRasterCenter(centerUrl: string, position: string) {
	const url = position ? `${centerUrl}?${position}` : undefined;

	return useQuery({
		queryFn: url ? () => fetchMapJson<Array<RasterPhoto>>(url) : skipToken,
		queryKey: ['raster-center', url],
		retry: false,
	});
}
