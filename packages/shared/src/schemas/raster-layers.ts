import { z } from 'zod';

// IDs become part of a tile's URL and of its path on disk
const RasterIdSchema = z.string().regex(/^[a-z\d-]+$/);

const RasterEditionSchema = z.object({
	id: RasterIdSchema,
	note: z.string().optional(),
	year: z.number().optional(),
});

const RasterAreaSchema = z.object({
	// West, south, east, north
	bounds: z.tuple([z.number(), z.number(), z.number(), z.number()]),
	editions: z.array(RasterEditionSchema).min(1),
});

const RasterLayerSchema = z.object({
	areas: z.array(RasterAreaSchema),
	attribution: z.string(),
	id: RasterIdSchema,
	keepTiles: z.enum(['all', 'imagery', 'none']),
	label: z.string(),
	maxZoom: z.number(),
	minZoom: z.number(),
	// Takes `{edition}`, `{x}`, `{y}` and `{z}`
	tileUrl: z.string(),
	tooltip: z.string(),
});

export const RasterLayersSchema = z.array(RasterLayerSchema);

export type RasterArea = z.infer<typeof RasterAreaSchema>;
export type RasterEdition = z.infer<typeof RasterEditionSchema>;
export type RasterLayerDefinition = z.infer<typeof RasterLayerSchema>;
