import { writeFileAtomic } from '@spectralcodex/shared/files';
import { isMissingTile } from '@spectralcodex/shared/map-tiles';
import { UserError } from '@xsynaptic/astro-scripts';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { isExistingFile } from '#shared/files.ts';

export interface DownloadOptions {
	signal: AbortSignal;
	sourcePath: string;
	timeoutMs?: number;
}

const maxAttempts = 3;
const retryDelayMs = 1000;

function checkResponse(response: Response) {
	if (!response.ok) throw new UserError(`${response.url} responded ${String(response.status)}`);
}

export function createDownloads({ signal, sourcePath, timeoutMs = 60_000 }: DownloadOptions) {
	async function request(url: string) {
		for (let attempt = 1; ; attempt++) {
			try {
				return await fetch(url, {
					signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
				});
			} catch (error) {
				if (attempt === maxAttempts || signal.aborted) throw error;

				await delay(retryDelayMs, undefined, { signal });
			}
		}
	}

	function getPath(name: string) {
		return path.join(sourcePath, name);
	}

	async function loadFile(name: string, url: string) {
		const filePath = getPath(name);

		if (!(await isExistingFile(filePath))) {
			const response = await request(url);

			checkResponse(response);
			await writeFileAtomic(filePath, new Uint8Array(await response.arrayBuffer()));
		}

		return filePath;
	}

	async function loadTile(
		name: string,
		url: string,
		checkTile: (bytes: Uint8Array) => Promise<unknown>,
	) {
		const filePath = getPath(name);

		if (await isExistingFile(filePath)) return filePath;

		const response = await request(url);
		const bytes = new Uint8Array(await response.arrayBuffer());

		if (isMissingTile(response.status, bytes)) {
			await writeFileAtomic(filePath, new Uint8Array());

			return filePath;
		}

		checkResponse(response);
		await checkTile(bytes);
		await writeFileAtomic(filePath, bytes);

		return filePath;
	}

	return { isSaved: (name: string) => isExistingFile(getPath(name)), loadFile, loadTile };
}
