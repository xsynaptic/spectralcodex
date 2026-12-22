import { phosphorIcons } from '@spectralcodex/shared/icons';
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const stylesheet = readFileSync(new URL('../../styles/icons.css', import.meta.url), 'utf8');

const controlGlyphs = {
	'maplibregl-ctrl-compass': 'navigation-arrow-bold',
	'maplibregl-ctrl-fullscreen': 'corners-out-bold',
	'maplibregl-ctrl-geolocate': 'gps-fix-bold',
	'maplibregl-ctrl-geolocate-background': 'gps-bold',
	'maplibregl-ctrl-geolocate-background-error': 'gps-bold',
	'maplibregl-ctrl-shrink': 'corners-in-bold',
	'maplibregl-ctrl-zoom-in': 'plus-bold',
	'maplibregl-ctrl-zoom-out': 'minus-bold',
} as const;

function getGlyphPaths() {
	const rules = stylesheet.matchAll(/([^{}]+)\{\s*--map-glyph: url\("[^"]*d='([^']+)'/g);

	return [...rules].flatMap(([, selectors = '', path = '']) =>
		Array.from(selectors.matchAll(/button\.([\w-]+)/g), ([, control]) => ({ control, path })),
	);
}

describe('map control glyphs', () => {
	test('every control in the stylesheet draws its record entry', () => {
		const glyphs = getGlyphPaths();

		expect(new Set(glyphs.map((glyph) => glyph.control))).toEqual(
			new Set(Object.keys(controlGlyphs)),
		);
		expect(glyphs).toHaveLength(Object.keys(controlGlyphs).length);

		for (const { control, path } of glyphs) {
			expect(path).toBe(phosphorIcons[controlGlyphs[control as keyof typeof controlGlyphs]]);
		}
	});
});
