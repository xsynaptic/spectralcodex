export interface DataLayer {
	attribution: string;
	id: string;
	label: string;
	levels: ReadonlyArray<number>;
	tooltip: string;
	unit: string;
}

const ghslAttribution =
	'<a href="https://human-settlement.emergency.copernicus.eu/" target="_blank">GHSL</a>';

const populationLevels = [1250, 2500, 5000, 10_000, 20_000, 40_000];

export const dataLayers = [
	{
		attribution: ghslAttribution,
		id: 'buildings-1975',
		label: 'Buildings 1975',
		levels: [5, 10, 20, 30, 40, 50],
		tooltip: 'Ground covered by buildings of any kind, estimated from satellite images',
		unit: '% built over',
	},
	{
		attribution: ghslAttribution,
		id: 'population-1975',
		label: 'Population 1975',
		levels: populationLevels,
		tooltip: 'GHSL as published: the 2010 census projected back to 1975, placed on buildings',
		unit: 'per km²',
	},
	{
		attribution: `${ghslAttribution} | <a href="https://wenlab501.github.io/censusmap/zh/" target="_blank">Taiwan Interactive Census Atlas</a>`,
		id: 'population-1966',
		label: 'Population 1966',
		levels: populationLevels,
		tooltip:
			'1966 census totals for each township, spread over its 1975 residential buildings. Empty in Penghu, central Taichung and Tainan, and the Zhongshan districts of Taipei and Keelung',
		unit: 'per km²',
	},
] as const satisfies ReadonlyArray<DataLayer>;

export type DataLayerId = (typeof dataLayers)[number]['id'];

export function getDataLayerFileName(id: string) {
	return `${id}.geojson`;
}
