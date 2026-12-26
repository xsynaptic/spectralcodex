import * as R from 'remeda';

interface ThemeReference {
	id: string;
}

interface PointWithThemes {
	themes?: Array<ThemeReference> | undefined;
	title?: string | undefined;
}

interface LocationWithThemes {
	geometry: Array<PointWithThemes> | PointWithThemes;
	themes?: Array<ThemeReference> | undefined;
}

function getUniqueThemes(themes: Array<ThemeReference>) {
	return R.uniqueBy(themes, ({ id }) => id);
}

export function getPointThemesIssues({ geometry, themes = [] }: LocationWithThemes) {
	if (!Array.isArray(geometry)) return [];

	const locationThemeIds = new Set(themes.map(({ id }) => id));
	const issues: Array<{ message: string; path: Array<number | string> }> = [];

	for (const [pointIndex, point] of geometry.entries()) {
		const pointThemes = point.themes ?? [];

		for (const [themeIndex, { id }] of pointThemes.entries()) {
			if (!locationThemeIds.has(id)) continue;

			issues.push({
				message: `Theme "${id}" is on both the Location and its Point "${point.title ?? String(pointIndex)}"; keep it on one`,
				path: ['geometry', pointIndex, 'themes', themeIndex],
			});
		}
	}

	return issues;
}

export function resolvePointThemes<T extends LocationWithThemes>(data: T): T {
	const { geometry, themes = [] } = data;

	if (!Array.isArray(geometry) || geometry.every((point) => !point.themes)) return data;

	return {
		...data,
		geometry: geometry.map((point) => ({
			...point,
			themes: getUniqueThemes([...themes, ...(point.themes ?? [])]),
		})),
		themes: getUniqueThemes([...themes, ...geometry.flatMap((point) => point.themes ?? [])]),
	};
}
