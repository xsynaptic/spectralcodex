import type { KnipConfig } from 'knip';

export default {
	workspaces: {
		'.': {
			// MDX auto-import components; referenced via satteri-auto-import, not static imports
			// The inventory page is injected as a route under `astro dev`, never imported
			entry: [
				'src/components/mdx/*.astro',
				'src/dev/inventory/inventory.astro',
				'src/dev/inventory/inventory-og-image.ts',
				'src/lib/atlas/atlas-directive.ts', // Client directive entrypoint; registered by path, not imported
				'deploy/cache-warmer/cache-warm.ts', // Docker container entrypoint, not imported
			],
		},
		'packages/content': {
			entry: ['.mdxlintrc.mjs', 'global.d.ts'],
			ignoreBinaries: ['check-content', 'content-schemas', 'fix-content', 'validate-content'],
		},
		'packages/content-demo': {
			entry: ['.mdxlintrc.mjs'],
			ignoreBinaries: ['check-content-demo', 'fix-content-demo'],
		},
		'packages/scripts': {
			ignoreDependencies: [
				'@fontsource/.+', // loaded dynamically via require.resolve in og-image
			],
		},
	},
} satisfies KnipConfig;
