export const statsSeriesClasses = {
	duration: 'stats-series-duration',
	pages: 'stats-series-pages',
} as const;

export const statsSwatchClasses = {
	duration: 'stats-swatch-duration',
	median: 'stats-swatch-median',
	pages: 'stats-swatch-pages',
} as const;

export type StatsSeries = keyof typeof statsSeriesClasses;

export type StatsSwatch = keyof typeof statsSwatchClasses;
