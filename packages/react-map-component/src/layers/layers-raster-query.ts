import { keepPreviousData, skipToken, useQuery } from '@tanstack/react-query';

import { fetchMapJson } from '#data/data-query.ts';

interface RasterYear {
	id?: string;
	label: string;
	tooltip: string;
	year: number;
}

export interface RasterLayer {
	attribution: string;
	id: string;
	label: string;
	maxZoom: number;
	minZoom: number;
	tileUrl: string;
	tooltip: string;
	years: Array<RasterYear>;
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
