import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';

import { fetchMapJson } from '#data/data-query.ts';

export interface RasterLayer {
	attribution: string;
	center?: { note?: string | undefined; year?: number | undefined };
	id: string;
	label: string;
	maxZoom: number;
	minZoom: number;
	tileUrl: string;
	tooltip: string;
	years: Array<{ isPartial: boolean; year: number }>;
}

export function useRasterLayers(
	url: string,
	{ bounds, isEnabled, year }: { bounds: string; isEnabled: boolean; year: number | undefined },
) {
	const params = new URLSearchParams({ bounds });

	if (year !== undefined) params.set('year', String(year));

	const lookupUrl = `${url}?${params.toString()}`;

	return useQuery({
		placeholderData: keepPreviousData,
		queryFn: isEnabled && bounds ? () => fetchMapJson<Array<RasterLayer>>(lookupUrl) : skipToken,
		queryKey: ['raster-layers', lookupUrl],
	});
}
