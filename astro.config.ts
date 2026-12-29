import { satteri } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import node from '@astrojs/node';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { astroCacheDir } from '@spectralcodex/shared/constants';
import { imageQualityByFormat } from '@spectralcodex/shared/images';
import { openGraphBasePath } from '@spectralcodex/shared/open-graph';
import {
	contentDataPathDefault,
	contentMediaPathDefault,
	customCachePathDefault,
	getCachePaths,
} from '@spectralcodex/shared/paths';
import { siteBasePath } from '@spectralcodex/shared/routing';
import tailwindcss from '@tailwindcss/vite';
import buildLogger from '@xsynaptic/astro-build-logger';
import fontDevtools from '@xsynaptic/astro-font-devtools';
import imagePipeline from '@xsynaptic/astro-image-pipeline';
import pagefind from '@xsynaptic/astro-pagefind';
import { sitemapLastmod } from '@xsynaptic/astro-sitemap-lastmod';
import { autoImport } from '@xsynaptic/satteri-auto-import';
import { imgGroupSatteriPlugin } from '@xsynaptic/satteri-img-group';
import { trailingSlash as trailingSlashPlugin } from '@xsynaptic/satteri-trailing-slash';
import { wrapCjk } from '@xsynaptic/satteri-wrap-cjk';
import compressor from 'astro-compressor';
import { defineConfig, envField, fontProviders } from 'astro/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';

import atlas from './config/atlas-integration.ts';
import { cssTarget } from './config/css-target.ts';
import devDataLayers from './config/data-layers-integration.ts';
import devInventory from './config/inventory-integration.ts';
import { mdxComponentFiles } from './config/mdx-components.ts';
import devRasterLayers from './config/raster-layers/raster-layers-integration.ts';
import { getUrlPathIndexing } from './config/seo-indexing.ts';

const imageBaseUrlDefault = '/_img';

const env = loadEnv(process.env.NODE_ENV ?? 'development', process.cwd(), '');
const buildAssetsPath = env.BUILD_ASSETS_PATH;
const devServerUrl = env.DEV_SERVER_URL ?? 'http://localhost:4321/';
const prodServerUrl = env.PROD_SERVER_URL;

// `astro:env` reads an empty value as unset, so these have to do the same or the integrations and pages would disagree
const contentMediaPath = env.CONTENT_MEDIA_PATH || contentMediaPathDefault;
const customCachePath = env.CUSTOM_CACHE_PATH || customCachePathDefault;
const imageBaseUrl = env.IMAGE_BASE_URL || imageBaseUrlDefault;

const isProduction = process.env.NODE_ENV === 'production';

const isSsr = process.env.BUILD_OUTPUT_PATH === './dist/server';

const trailingSlash = 'always';

const outDirPath = fileURLToPath(new URL('dist/', import.meta.url));
const assetsPath = buildAssetsPath ?? '_astro';

function isPrecompressed(filePath: string) {
	const distFilePath = path.relative(outDirPath, filePath);

	if (/^api\/map\/[^/]+\.json$/.test(distFilePath)) return true;

	return distFilePath.startsWith(`${assetsPath}/`) && /\.(?:css|js)$/.test(distFilePath);
}

const lastmod = sitemapLastmod({ filePath: getCachePaths(customCachePath).sitemapLastmodPath });

export default defineConfig({
	base: siteBasePath,
	build: {
		...(buildAssetsPath ? { assets: buildAssetsPath } : {}),
	},
	cacheDir: astroCacheDir,
	site: isProduction && prodServerUrl ? prodServerUrl : devServerUrl,
	trailingSlash: isProduction ? trailingSlash : 'ignore',
	...(isSsr
		? {
				adapter: node({
					mode: 'standalone',
				}),
			}
		: {}),
	env: {
		schema: {
			CONTENT_DATA_PATH: envField.string({
				access: 'public',
				context: 'server',
				default: contentDataPathDefault,
			}),
			CONTENT_MEDIA_PATH: envField.string({
				access: 'public',
				context: 'server',
				default: contentMediaPathDefault,
			}),
			CUSTOM_CACHE_PATH: envField.string({
				access: 'public',
				context: 'server',
				default: customCachePathDefault,
				optional: true,
			}),
			IMAGE_BASE_URL: envField.string({
				access: 'public',
				context: 'server',
				default: imageBaseUrlDefault,
			}),
			MAP_PROTOMAPS_API_KEY: envField.string({
				access: 'public',
				context: 'client',
				optional: true,
			}),
			SHARE_DIALOG_SHOW: envField.boolean({
				access: 'public',
				context: 'server',
				default: true,
			}),
			UMAMI_DOMAIN: envField.string({ access: 'public', context: 'client', optional: true }),
			UMAMI_ID: envField.string({ access: 'public', context: 'client', optional: true }),
			WEBMENTION_API_KEY: envField.string({
				access: 'secret',
				context: 'server',
				optional: true,
			}),
			WEBMENTION_DOMAIN: envField.string({
				access: 'public',
				context: 'client',
				optional: true,
			}),
			WEBMENTIONS_SHOW: envField.boolean({
				access: 'public',
				context: 'server',
				default: false,
			}),
		},
	},
	experimental: {
		contentIntellisense: true,
	},
	// The fallback fonts are listed in theme.css, because Chinese fonts have to follow each Latin font there
	fonts: [
		{
			cssVariable: '--font-commissioner',
			fallbacks: [],
			name: 'Commissioner',
			optimizedFallbacks: false,
			provider: fontProviders.google(),
			styles: ['normal'],
			subsets: ['latin', 'latin-ext', 'vietnamese'],
			weights: ['300 700'],
		},
		{
			cssVariable: '--font-geologica',
			fallbacks: [],
			name: 'Geologica',
			optimizedFallbacks: false,
			provider: fontProviders.google(),
			styles: ['normal'],
			subsets: ['latin', 'latin-ext', 'vietnamese'],
			weights: ['300 700'],
		},
		{
			cssVariable: '--font-lora',
			fallbacks: [],
			name: 'Lora',
			optimizedFallbacks: false,
			provider: fontProviders.fontsource(),
			styles: ['normal', 'italic'],
			subsets: ['latin', 'latin-ext', 'vietnamese'],
			weights: ['400 700'],
		},
	],
	integrations: [
		react({
			include: ['**/packages/react-*/**/*.{ts,tsx}', '@spectralcodex/react-*'],
		}),
		mdx(),
		sitemap({
			filter: (page) => getUrlPathIndexing(new URL(page).pathname).index,
			serialize: lastmod.serialize,
		}),
		lastmod.integration,
		pagefind({
			indexConfig: {
				excludeSelectors: [
					"[id='footnote-label']",
					"[id^='user-content-fnref']",
					'[data-footnote-backref]',
				],
			},
		}),
		atlas(),
		imagePipeline({
			baseUrl: imageBaseUrl,
			cards: {
				renderer: 'packages/scripts/src/og-image/card-renderer.ts',
				route: `/${openGraphBasePath}/`,
			},
			encoding: {
				jpg: { quality: imageQualityByFormat.jpg },
				webp: { quality: imageQualityByFormat.webp },
			},
			mediaPath: contentMediaPath,
			placeholders: { pixels: 200, saturation: 1.2, webp: { quality: 30 } },
			storePath: getCachePaths(customCachePath).imagesPath,
		}),
		compressor({
			gzip: false,
			hooks: { fileFilter: ({ filePath }) => isPrecompressed(filePath) },
			zstd: false,
		}),
		buildLogger(),
		fontDevtools({
			providers: ['google', 'fontsource'],
			targets: ['--font-display', '--font-sans', '--font-serif'],
		}),
		devDataLayers({ cachePath: customCachePath }),
		devInventory(),
		devRasterLayers({ cachePath: customCachePath }),
	],
	markdown: {
		processor: satteri({
			hastPlugins: [wrapCjk({ value: 'cjk-text' }), trailingSlashPlugin({ trailingSlash })],
			mdastPlugins: [
				autoImport({
					imports: [
						Object.fromEntries(
							Object.entries(mdxComponentFiles).map(([name, file]) => [
								`./src/components/mdx/${file}.astro`,
								[['default', name]],
							]),
						),
					],
				}),
				imgGroupSatteriPlugin({
					contexts: {
						carousel: { disallowedAttributes: ['columns'], minImages: 2 },
						grid: {},
					},
					defaultContext: 'grid',
					layouts: ['default', 'wide', 'full'],
				}),
			],
		}),
	},
	prefetch: { prefetchAll: true },
	prerenderConflictBehavior: 'error',
	vite: {
		build: {
			// Only the smallest client scripts are inlined, so browsers can cache the larger ones separately
			assetsInlineLimit: 1024,
			cssTarget,
		},
		css: {
			lightningcss: {
				// We never show MapLibre's logo control, and the images embedded in its rules make up half of maplibre-gl.css
				unusedSymbols: ['maplibregl-ctrl-logo'],
			},
		},
		environments: {
			client: {
				build: {
					rolldownOptions: {
						output: {
							entryFileNames: ({ name }) =>
								`${assetsPath}/${name.replace('_astro_type_script_index_0_lang', '')}.[hash].js`,
						},
					},
				},
			},
		},
		optimizeDeps: {
			include: ['@turf/centroid', '@turf/distance', '@turf/helpers'],
		},
		plugins: [tailwindcss()],
		server: {
			watch: {
				ignored: ['./*.md', '**/temp/**'],
			},
		},
	},
});
