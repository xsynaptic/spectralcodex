import { z } from 'zod';

const RasterIdSchema = z.string().regex(/^[a-z\d-]+$/);

const RasterEditionSchema = z.object({
	id: RasterIdSchema,
	note: z.string().optional(),
	year: z.number().optional(),
});

const RasterAreaSchema = z.object({
	bounds: z.tuple([z.number(), z.number(), z.number(), z.number()]),
	editions: z.array(RasterEditionSchema).min(1),
});

const RasterLayerSchema = z.object({
	areas: z.array(RasterAreaSchema),
	attribution: z.string(),
	id: RasterIdSchema,
	keepBlankTiles: z.boolean(),
	label: z.string(),
	maxZoom: z.number(),
	minZoom: z.number(),
	tileUrl: z.string(),
	tooltip: z.string(),
});

export const RasterLayersSchema = z.array(RasterLayerSchema);

export type RasterArea = z.infer<typeof RasterAreaSchema>;
export type RasterEdition = z.infer<typeof RasterEditionSchema>;
export type RasterLayerDefinition = z.infer<typeof RasterLayerSchema>;
