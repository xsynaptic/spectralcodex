import type { KnipConfig } from 'knip';

export default {
	workspaces: {
		'.': {
			// MDX components are added by satteri-auto-import, so nothing imports them directly
			// The inventory page is added as a route while `astro dev` runs, so nothing imports it either
			entry: [
				'src/components/mdx/*.astro',
				'src/dev/inventory/inventory.astro',
				'src/dev/inventory/inventory-og-image.ts',
				'src/lib/atlas/atlas-directive.ts', // This client directive is registered by its path, so nothing imports it
				'deploy/cache-warmer/cache-warm.ts', // The Docker container runs this file directly
			],
		},
		'packages/content': {
			entry: ['.mdxlintrc.mjs', 'global.d.ts'],
		},
		'packages/content-demo': {
			entry: ['.mdxlintrc.mjs'],
		},
		'packages/scripts': {
			ignoreDependencies: [
				'@fontsource/.+', // The og-image script finds these at runtime with `require.resolve`
			],
		},
	},
} satisfies KnipConfig;
