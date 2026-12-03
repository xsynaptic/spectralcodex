import type { Font } from 'takumi-js';

import { promises as fs } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

interface FontsourceConfig {
	// Font family name as referenced by `fontFamily` in the template
	name: string;
	// @fontsource package without the scope (*e.g.* noto-serif-tc)
	package: string;
	variants: Array<FontVariant>;
}

interface FontVariant {
	style: 'italic' | 'normal';
	// The named CJK subsets leave out rarer characters, which the numbered slices cover between them
	subsets: 'numbered' | Array<string>;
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
		variants: [{ style: 'normal', subsets: 'numbered', weight: 700 }],
	},
	{
		name: 'Noto Serif Thai',
		package: 'noto-serif-thai',
		variants: [{ style: 'normal', subsets: ['thai'], weight: 500 }],
	},
	{
		name: 'Zen Antique',
		package: 'zen-antique',
		variants: [{ style: 'normal', subsets: 'numbered', weight: 400 }],
	},
];

// @fontsource packages are resolved by a computed path, so knip cannot see them; see knip.config.ts
const resolver = createRequire(import.meta.url);

async function getFilenames(directory: string, packageName: string, variant: FontVariant) {
	const suffix = `-${String(variant.weight)}-${variant.style}.woff2`;

	if (variant.subsets !== 'numbered') {
		return variant.subsets.map((subset) => `${packageName}-${subset}${suffix}`);
	}

	const numbered = new RegExp(
		String.raw`^${packageName}-\d+-${String(variant.weight)}-${variant.style}\.woff2$`,
	);
	const filenames = await fs.readdir(directory);

	return filenames.filter((filename) => numbered.test(filename));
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
