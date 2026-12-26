import { describe, expect, test, vi } from 'vitest';
import { z } from 'zod';

import { GeometryPointsArraySchema, GeometryPointsSchema } from '#lib/schemas/geometry.ts';

vi.mock('astro:content', () => ({ reference: () => z.string() }));

describe('GeometryPointsArraySchema', () => {
	const coordinates = [121.5, 25] as const;

	test('every Point of a Location with several needs a title', () => {
		expect(
			GeometryPointsArraySchema.safeParse([
				{ coordinates, title: 'North Block' },
				{ coordinates, title: 'South Block' },
			]).success,
		).toBe(true);
		expect(
			GeometryPointsArraySchema.safeParse([
				{ coordinates, title: 'North Block' },
				{ coordinates, title_zh: '南街' },
			]).success,
		).toBe(false);
	});

	test('a lone Point in a list needs no title', () => {
		expect(GeometryPointsArraySchema.safeParse([{ coordinates }]).success).toBe(true);
	});

	test('only a Location with several Points names Themes on a Point', () => {
		const point = { coordinates, themes: ['theaters'], title: 'North Block' };

		expect(
			GeometryPointsArraySchema.safeParse([point, { coordinates, title: 'South Block' }]).success,
		).toBe(true);
		expect(GeometryPointsArraySchema.safeParse([point]).success).toBe(false);
		expect(GeometryPointsSchema.safeParse(point).success).toBe(false);
	});
});
