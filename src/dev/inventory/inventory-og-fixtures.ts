import type {
	OpenGraphCardInput,
	OpenGraphVariant,
	PageOpenGraphCard,
} from '@spectralcodex/shared/open-graph';

import { probeLuminanceTop } from '@spectralcodex/scripts/og-image';
import path from 'node:path';

import {
	getSampleImages,
	sampleTitleChinese,
	sampleTitleThai,
} from '#dev/inventory/inventory-fixtures.ts';
import { getCatalog } from '#lib/catalog/catalog-data.ts';
import { getImagesCollection } from '#lib/collections/images/images-data.ts';
import { getLocationsCollection } from '#lib/collections/locations/locations-data.ts';
import { getPostsCollection } from '#lib/collections/posts/posts-data.ts';
import { createEntryCardFunction, getAtlasCard, getHomepageCard } from '#lib/utils/seo-cards.ts';

interface OpenGraphSample {
	imagePath: string;
	input: OpenGraphCardInput;
	isBlurred: boolean;
}

export interface SampleOpenGraphCard extends OpenGraphSample {
	key: string;
}

const openGraphLuminanceSampleCount = 24;

const openGraphTitleSamples = [
	{
		key: 'title-long',
		title:
			'Former Taiwan Sugar Corporation Narrow-Gauge Locomotive Workshops and Cane Loading Sidings at Huwei',
		titleZh: '臺灣糖業股份有限公司虎尾糖廠輕便鐵道機車工場與甘蔗裝載側線',
	},
	{
		key: 'title-zh',
		title: 'Taiwan Sugar Railway',
		titleZh: sampleTitleChinese.value,
	},
	{
		key: 'title-ja',
		title: 'Monopoly Bureau of the Government-General of Taiwan',
		// Shinjitai, because Zen Antique has no glyphs for the traditional forms
		titleJa: '台湾総督府専売局',
	},
	{
		key: 'title-th',
		title: 'Bangkok Railway Station',
		titleTh: sampleTitleThai.value,
	},
];

export function getSampleOpenGraphCardSrc(variant: OpenGraphVariant, key: string) {
	return `/inventory/og/${variant}/${key}.jpg`;
}

async function createSampleOpenGraphCards() {
	const [posts, locations, images, sampleImages, getEntryCard, catalog] = await Promise.all([
		getPostsCollection(),
		getLocationsCollection(),
		getImagesCollection(),
		getSampleImages(),
		createEntryCardFunction(),
		getCatalog(),
	]);

	function toSample(card: PageOpenGraphCard): Array<OpenGraphSample> {
		const image = images.entriesMap.get(card.image.id);

		return image
			? [
					{
						imagePath: path.resolve(image.data.path),
						input: card.input,
						isBlurred: card.image.isBlurred,
					},
				]
			: [];
	}

	const candidates = [...posts.entries, ...locations.entries].flatMap((entry) =>
		toSample(getEntryCard(entry)),
	);

	const groundCandidates = candidates.filter(
		({ input, isBlurred }) => !isBlurred && !('titleZh' in input && input.titleZh),
	);

	const ranked = await Promise.all(
		groundCandidates.slice(0, openGraphLuminanceSampleCount).map(async (candidate) => ({
			candidate,
			luminance: await probeLuminanceTop(candidate.imagePath),
		})),
	);

	ranked.sort((first, second) => second.luminance - first.luminance);

	const groundBright = ranked[0]?.candidate;
	const groundDark = ranked.at(-1)?.candidate;

	const titleImage = sampleImages.landscape[0];

	const titleCards = titleImage
		? openGraphTitleSamples.map(({ key, ...input }) => ({
				imagePath: path.resolve(titleImage.data.path),
				input,
				isBlurred: false,
				key,
			}))
		: [];

	const [homepage] = toSample(getHomepageCard());
	const [atlas] = toSample(
		getAtlasCard({ locationCount: catalog.byCollection('locations').length }),
	);

	return [
		...toOpenGraphCard('ground-dark', groundDark),
		...toOpenGraphCard('ground-bright', groundBright),
		...titleCards,
		...toOpenGraphCard(
			'image-fallback',
			candidates.find(({ isBlurred }) => isBlurred),
		),
		...toOpenGraphCard('homepage', homepage),
		...toTemplateGround('homepage-bright', homepage, groundBright),
		...toTemplateGround('homepage-dark', homepage, groundDark),
		...toOpenGraphCard('atlas', atlas),
		...toTemplateGround('atlas-bright', atlas, groundBright),
		...toTemplateGround('atlas-dark', atlas, groundDark),
	];
}

function toTemplateGround(
	key: string,
	card: OpenGraphSample | undefined,
	ground: OpenGraphSample | undefined,
): Array<SampleOpenGraphCard> {
	return card && ground ? [{ ...ground, input: card.input, key }] : [];
}

function toOpenGraphCard(
	key: string,
	card: OpenGraphSample | undefined,
): Array<SampleOpenGraphCard> {
	return card ? [{ key, ...card }] : [];
}

let sampleOpenGraphCards: Promise<Array<SampleOpenGraphCard>> | undefined;

export function getSampleOpenGraphCards() {
	if (!sampleOpenGraphCards) {
		sampleOpenGraphCards = createSampleOpenGraphCards();
	}

	return sampleOpenGraphCards;
}
