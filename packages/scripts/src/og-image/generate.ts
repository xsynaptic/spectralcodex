import type { OpenGraphCardRecord } from '@spectralcodex/shared/open-graph';
import type { ReactElement } from 'react';
import type { Font, MeasuredNode } from 'takumi-js';

import { openGraphDefaultVariant, openGraphVariants } from '@spectralcodex/shared/open-graph';
import { openImageSource } from '@xsynaptic/astro-image-pipeline/node';
import { measure, render } from 'takumi-js';
import { Renderer } from 'takumi-js/node';

import { getOpenGraphElement } from '#og-image/templates/index.tsx';

// The quality is high because social platforms compress the image again
const jpegQuality = 90;

// A horizontal band of the image, given as fractions of its height
type LuminanceZone = [start: number, end: number];

const luminanceZoneTop: LuminanceZone = [0.1, 0.2];
const luminanceZoneBottom: LuminanceZone = [0.7, 0.9];

interface ImageCropRequest {
	blur?: number;
	fit: 'cover' | 'inside';
	height: number;
	position?: 'centre' | 'top';
	width: number;
}

export interface ProcessedImage {
	data: Buffer;
	height: number;
	// The average brightness of the bottom zone, from 0 to 255
	luminanceBottom: number;
	// The average brightness of the top zone, from 0 to 255
	luminanceTop: number;
	width: number;
}

export interface OpenGraphSource {
	crop: (request: ImageCropRequest) => Promise<ProcessedImage>;
	isBlurred: boolean;
}

export type MeasureElement = (element: ReactElement) => Promise<MeasuredNode>;

export interface TemplateContext {
	measure: MeasureElement;
	source: OpenGraphSource | undefined;
}

interface RawImage {
	data: Buffer;
	info: { height: number; width: number };
}

// The renderer keeps the fonts and glyph outlines it has loaded, so one is built and reused for every card
export function createRenderer({ fonts }: { fonts: Array<Font> }) {
	const renderer = new Renderer();

	return async function renderOpenGraphImage(
		{ variant = openGraphDefaultVariant, ...input }: OpenGraphCardRecord,
		source?: OpenGraphSource,
	): Promise<Uint8Array> {
		const { height, width } = openGraphVariants[variant];

		const context = {
			measure: (element: ReactElement) => measure(element, { fonts, height, renderer, width }),
			source,
		};

		return render(await getOpenGraphElement({ context, input, variant }), {
			fonts,
			format: 'jpeg',
			height,
			quality: jpegQuality,
			renderer,
			width,
		});
	};
}

export function decodeSource({
	imageInput,
	isBlurred,
}: {
	imageInput: string;
	isBlurred: boolean;
}): OpenGraphSource {
	const crops = new Map<string, Promise<ProcessedImage>>();

	return {
		crop(request) {
			const key = JSON.stringify(request);
			const cached = crops.get(key);

			if (cached) return cached;

			const crop = cropImage(imageInput, request);

			crops.set(key, crop);

			return crop;
		},
		isBlurred,
	};
}

// This reads a small copy of the image, so many candidates can be compared before any card is rendered
export async function probeLuminanceTop(imageInput: string): Promise<number> {
	const width = 120;
	const height = 64;

	const image = await openImageSource(imageInput)
		.resize({ fit: 'cover', height, position: 'top', width })
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });

	return zoneLuminance(image, luminanceZoneTop);
}

// The crop stays as raw pixels because both Takumi and the brightness check can read them without an encoding step
async function cropImage(
	imageInput: string,
	{ blur, fit, height, position, width }: ImageCropRequest,
): Promise<ProcessedImage> {
	const pipeline = openImageSource(imageInput).resize({
		fit,
		height,
		width,
		...(position ? { position } : {}),
	});

	if (blur) pipeline.blur(blur);

	const { data, info } = await pipeline.ensureAlpha().raw().toBuffer({ resolveWithObject: true });

	return {
		data,
		height: info.height,
		luminanceBottom: zoneLuminance({ data, info }, luminanceZoneBottom),
		luminanceTop: zoneLuminance({ data, info }, luminanceZoneTop),
		width: info.width,
	};
}

// Reading every 16th pixel is precise enough, because the result only decides between light and dark text
function zoneLuminance({ data, info }: RawImage, [start, end]: LuminanceZone): number {
	const from = Math.floor(info.height * start) * info.width * 4;
	const to = Math.floor(info.height * end) * info.width * 4;

	let total = 0;
	let count = 0;

	for (let index = from; index < to; index += 4 * 16) {
		total +=
			0.299 * (data[index] ?? 0) + 0.587 * (data[index + 1] ?? 0) + 0.114 * (data[index + 2] ?? 0);
		count++;
	}

	return count > 0 ? Math.round(total / count) : 0;
}
