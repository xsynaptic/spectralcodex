import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';

import { fetchMapJson } from '#data/data-query.ts';

export interface RasterLayer {
	attribution: string;
	center?: { note?: string | undefined; year?: number | undefined };
	id: string;
	label: string;
	maxZoom: number;
	minZoom: number;
	tooltip: string;
	years: Array<{ isPartial: boolean; year: number }>;
}

export function useRasterLayers(
	url: string,
	{ bounds, isEnabled, year }: { bounds: string; isEnabled: boolean; year: number },
) {
	return useQuery({
		placeholderData: keepPreviousData,
		queryFn:
			isEnabled && bounds
				? () => fetchMapJson<Array<RasterLayer>>(`${url}?bounds=${bounds}&year=${String(year)}`)
				: skipToken,
		queryKey: ['raster-layers', url, bounds, year],
	});
}
