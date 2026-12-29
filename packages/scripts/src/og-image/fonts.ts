import type { Font } from 'takumi-js';

import { promises as fs } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

interface FontsourceConfig {
	// The family name that the templates use in `fontFamily`
	name: string;
	// The @fontsource package name without its scope, such as noto-serif-tc
	package: string;
	variants: Array<FontVariant>;
}

interface FontVariant {
	// This subset is loaded from its numbered slices, because the single file for it leaves out rarer characters
	slicedSubset?: string;
	style: 'italic' | 'normal';
	subsets: Array<string>;
	weight: number;
}

const fontConfigs: Array<FontsourceConfig> = [
	{
		name: 'Lora',
		package: 'lora',
		variants: [{ style: 'normal', subsets: ['latin', 'latin-ext'], weight: 700 }],
	},
	{
		name: 'Noto Serif TC',
		package: 'noto-serif-tc',
		variants: [
			{
				slicedSubset: 'chinese-traditional',
				style: 'normal',
				// The `extra` file holds thousands of rare Han characters that the slices leave out
				subsets: ['extra', 'latin-ext'],
				weight: 700,
			},
		],
	},
	{
		name: 'Noto Serif Thai',
		package: 'noto-serif-thai',
		variants: [{ style: 'normal', subsets: ['thai'], weight: 500 }],
	},
	{
		name: 'Zen Antique',
		package: 'zen-antique',
		variants: [{ slicedSubset: 'japanese', style: 'normal', subsets: ['extra'], weight: 400 }],
	},
];

// The package path is computed, so knip cannot see these dependencies and knip.config.ts ignores them
const resolver = createRequire(import.meta.url);

async function getFilenames(directory: string, packageName: string, variant: FontVariant) {
	const suffix = `${String(variant.weight)}-${variant.style}`;
	const named = variant.subsets.map((subset) => `${packageName}-${subset}-${suffix}.woff2`);

	if (!variant.slicedSubset) return named;

	const slice = new RegExp(
		String.raw`^${packageName}-${variant.slicedSubset}-${suffix}-\d+\.woff2$`,
	);
	const filenames = await fs.readdir(directory);
	const slices = filenames.filter((filename) => slice.test(filename));

	// Without this check, a release that renames the slices would quietly leave CJK titles off the cards
	if (slices.length === 0) {
		throw new Error(`No ${variant.slicedSubset} slices found in @fontsource/${packageName}`);
	}

	return [...slices, ...named];
}

export async function loadOpenGraphFonts(): Promise<Array<Font>> {
	const fonts: Array<Font> = [];

	for (const config of fontConfigs) {
		const packageJson = resolver.resolve(`@fontsource/${config.package}/package.json`);
		const directory = path.join(path.dirname(packageJson), 'files');

		for (const variant of config.variants) {
			const filenames = await getFilenames(directory, config.package, variant);

			for (const filename of filenames) {
				fonts.push({
					data: await fs.readFile(path.join(directory, filename)),
					name: config.name,
					style: variant.style,
					weight: variant.weight,
				});
			}
		}
	}

	return fonts;
}
