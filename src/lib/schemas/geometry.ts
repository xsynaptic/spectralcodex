import type { Position } from 'geojson';

import { LocationCategoryEnum, LocationStatusEnum } from '@spectralcodex/shared/map';
import { reference } from 'astro:content';
import { z } from 'zod';

import { LocationTwHeritageSchema } from '#lib/collections/locations/locations-schemas.ts';
import { createMultilingualSchemas, titleMultilingualSchema } from '#lib/i18n/i18n-schemas.ts';
import { getRoundedLngLat } from '#lib/map/map-utils.ts';
import { NumericScaleSchema, TitleSchema } from '#lib/schemas/index.ts';

function validateCoordinates(coordinates: [number, number]) {
	if (!coordinates[0] || !coordinates[1]) {
		return {
			code: 'custom' as const,
			input: coordinates,
			message: `Coordinates should be an array of two numbers.`,
		};
	}
	if (Math.abs(coordinates[0]) > 180) {
		return {
			code: 'custom' as const,
			input: coordinates,
			message: `Longitude should be between 180 and -180; value was "${String(coordinates[0])}".`,
		};
	}
	if (Math.abs(coordinates[1]) > 90) {
		return {
			code: 'custom' as const,
			input: coordinates,
			message: `Latitude should be between 90 and -90; value was "${String(coordinates[1])}".`,
		};
	}
	return;
}

export const PositionSchema = z.tuple([z.number(), z.number()]).transform((value, ctx) => {
	const issueData = validateCoordinates(value);

	if (issueData) {
		ctx.addIssue(issueData);
		return z.NEVER;
	}

	return getRoundedLngLat(value) satisfies Position;
});

const pointThemesError =
	'A Location with one Point names its `themes` on the Location, not the Point';

export const GeometryPointsSchema = z.strictObject(
	{
		coordinates: PositionSchema,
		title: TitleSchema.optional(),
		...titleMultilingualSchema,
		address: z.string().optional(),
		category: z.enum(LocationCategoryEnum).optional(),
		description: z.string().optional(),
		heritage: LocationTwHeritageSchema.optional(),
		status: z.enum(LocationStatusEnum).optional(),
		...createMultilingualSchemas('address'),
		googleMapsUrl: z.url().optional(),
		imageFeatured: z.string().nullable().optional(),
		precision: NumericScaleSchema.optional(),
		wikipediaUrl: z.url().optional(),
	},
	{
		error: (issue) =>
			issue.code === 'unrecognized_keys' && issue.keys.includes('themes')
				? pointThemesError
				: undefined,
	},
);

export const GeometryPointsArraySchema = GeometryPointsSchema.extend({
	themes: reference('themes').array().optional(),
})
	.array()
	.refine((points) => points.length < 2 || points.every((point) => point.title !== undefined), {
		error: 'Every Point of a Location with several needs a `title`',
	})
	.refine((points) => points.length > 1 || points.every((point) => point.themes === undefined), {
		error: pointThemesError,
	});
