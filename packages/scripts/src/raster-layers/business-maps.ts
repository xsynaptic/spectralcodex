import type { Bounds } from '@spectralcodex/shared/map-tiles';

import type { Photo } from '#raster-layers/photo-catalog.ts';

interface BusinessMap {
	bounds: Bounds;
	layer: string;
	region: string;
	title: string;
	year: number;
}

const maps: Array<BusinessMap> = [
	{
		bounds: [121.474, 25.019, 121.548, 25.077],
		layer: 'Taipei_1928-png',
		region: 'taipei',
		title: '臺北市職業別明細圖',
		year: 1928,
	},
	{
		bounds: [121.727, 25.122, 121.762, 25.145],
		layer: 'Keelung_1929-png',
		region: 'keelung',
		title: '基隆市日本職業別明細圖',
		year: 1929,
	},
	{
		bounds: [120.253, 22.603, 120.31, 22.645],
		layer: 'Kaohsiung_1929-png',
		region: 'kaohsiung',
		title: '高雄市日本職業別明細圖',
		year: 1929,
	},
	{
		bounds: [121.55, 23.93, 121.67, 24.03],
		layer: 'Hualien_1931C-png',
		region: 'hualien',
		title: '花蓮港街職業明細圖',
		year: 1931,
	},
	{
		bounds: [120.953, 24.783, 120.991, 24.825],
		layer: 'Hsinchu_8K_1935-png',
		region: 'hsinchu',
		title: '新竹市職業別明細圖',
		year: 1935,
	},
	{
		bounds: [120.427, 23.464, 120.475, 23.499],
		layer: 'chiayi_1936-png',
		region: 'chiayi',
		title: '嘉義市職業別明細圖',
		year: 1936,
	},
	{
		bounds: [120.229, 22.584, 120.363, 22.685],
		layer: 'Kaohsiung_1936-png',
		region: 'kaohsiung',
		title: '高雄市職業別明細圖',
		year: 1936,
	},
	{
		bounds: [120.13, 22.95, 120.26, 23.04],
		layer: 'Tainan_1936-jpg',
		region: 'tainan',
		title: '臺南職業別明細圖',
		year: 1936,
	},
];

export const businessMaps = maps.map(({ bounds, layer, region, title, year }): Photo => ({
	bounds,
	id: `${region}-${String(year)}`,
	note: `${title} (${String(year)})`,
	tileSet: `https://gis.sinica.edu.tw/${region}/file-exists.php?img=${layer}`,
	year,
	yearLabel: String(year),
}));
