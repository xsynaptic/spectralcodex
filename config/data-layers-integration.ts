import type { AstroIntegration } from 'astro';
import type { ServerResponse } from 'node:http';

import { atlasDataLayersPath } from '@spectralcodex/shared/constants';
import { dataLayers, getDataLayerFileName } from '@spectralcodex/shared/data-layers';
import { getCachePaths } from '@spectralcodex/shared/paths';
import fs from 'node:fs/promises';
import path from 'node:path';

const filePaths = new Set(dataLayers.map(({ id }) => `/${getDataLayerFileName(id)}`));

export default function devDataLayers({ cachePath }: { cachePath: string }): AstroIntegration {
	const { dataLayersPath } = getCachePaths(path.resolve(cachePath));

	return {
		hooks: {
			'astro:server:setup': ({ logger, server }) => {
				async function serveDataLayer(pathname: string, response: ServerResponse) {
					try {
						const bytes = await fs.readFile(path.join(dataLayersPath, pathname));

						response.setHeader('Cache-Control', 'no-cache');
						response.setHeader('Content-Type', 'application/json');
						response.end(bytes);
					} catch (error) {
						logger.error(error instanceof Error ? error.message : String(error));
						response.statusCode = 404;
						response.end();
					}
				}

				server.middlewares.use(atlasDataLayersPath, (request, response, next) => {
					const { pathname } = new URL(request.url ?? '/', 'http://localhost');

					if (!filePaths.has(pathname)) {
						next();
						return;
					}

					void serveDataLayer(pathname, response);
				});
			},
		},
		name: 'dev-data-layers',
	};
}
