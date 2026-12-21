import type { Photo } from '#raster-layers/photo-catalog.ts';

import { coverageBounds } from '#raster-layers/sheet-grid.ts';

interface TopographicMap {
	id: string;
	layer: string;
	title: string;
	year: number;
	yearLabel?: string;
}

const maps: Array<TopographicMap> = [
	{ id: '1921', layer: 'JM25K_1921-png', title: '日治二萬五千分之一地形圖', year: 1921 },
	{ id: '1944-japan', layer: 'JM25K_1944-png', title: '日治地形圖(航照修正版)', year: 1944 },
	{ id: '1944-us', layer: 'AM25K_1944A-png', title: '美軍地形圖', year: 1944 },
	{ id: '1950', layer: 'TM25K_1950-png', title: '臺灣地形圖', year: 1950 },
	{ id: '1955', layer: 'TM25K_1955-png', title: '二萬五千分一臺灣省圖', year: 1955 },
	{
		id: '1966',
		layer: 'TM25K_1966-png',
		title: '臺灣二萬五千分一地形圖',
		year: 1966,
		yearLabel: '1957–69',
	},
	{ id: '1989', layer: 'TM25K_1989-jpg', title: '臺灣經建1版地形圖', year: 1989 },
	{ id: '1993', layer: 'TM25K_1993-jpg', title: '臺灣經建2版地形圖', year: 1993 },
	{ id: '2001', layer: 'TM25K_2001-jpg', title: '臺灣經建3版地形圖', year: 2001 },
];

export const topographicMaps = maps.map(
	({ id, layer, title, year, yearLabel = String(year) }): Photo => ({
		bounds: coverageBounds,
		id,
		note: `${title} (${yearLabel})`,
		tileSet: `https://gis.sinica.edu.tw/tileserver/file-exists.php?img=${layer}`,
		year,
		yearLabel,
	}),
);
