import { spawnSync } from 'node:child_process';

import type { DayRevision } from '#date-updated/parse-history.ts';

import { parseHistory } from '#date-updated/parse-history.ts';
import { getProseChange } from '#date-updated/prose-change.ts';

interface FindRewriteOptions {
	readBlob: (hash: string) => string;
	threshold: number;
}

const missingBlobPattern = /^0+$/;

function runGit(repositoryPath: string, args: Array<string>, input?: string) {
	const { error, status, stderr, stdout } = spawnSync('git', ['-C', repositoryPath, ...args], {
		input,
		maxBuffer: 2 ** 30,
	});

	if (error) throw error;
	if (status !== 0) throw new Error(`git ${args[0] ?? ''} failed: ${stderr.toString()}`);

	return stdout;
}

export function getRepositoryPath(directory: string) {
	return runGit(directory, ['rev-parse', '--show-toplevel']).toString().trim();
}

export function readHistory(repositoryPath: string, contentPath: string) {
	return parseHistory(
		runGit(repositoryPath, [
			'log',
			'--raw',
			'-z',
			'--no-abbrev',
			'-M',
			'-l0',
			'--format=commit:%as',
			'--',
			contentPath,
		]).toString(),
	);
}

export function readBlobs(repositoryPath: string, hashes: Array<string>) {
	const output = runGit(repositoryPath, ['cat-file', '--batch'], `${hashes.join('\n')}\n`);
	const blobs = new Map<string, string>();
	let offset = 0;

	for (const hash of hashes) {
		const headerEnd = output.indexOf('\n', offset);
		const size = Number(output.toString('utf8', offset, headerEnd).split(' ', 3)[2]);

		if (!Number.isSafeInteger(size)) throw new TypeError(`git has no blob ${hash}`);

		const start = headerEnd + 1;

		blobs.set(hash, output.toString('utf8', start, start + size));
		offset = start + size + 1;
	}

	return blobs;
}

export function isExistingBlob(hash: string) {
	return !missingBlobPattern.test(hash);
}

export function findLatestRewrite(
	revisions: Array<DayRevision>,
	{ readBlob, threshold }: FindRewriteOptions,
) {
	for (const { after, before, date } of revisions) {
		if (!isExistingBlob(before) || !isExistingBlob(after)) return;

		const change = getProseChange(readBlob(before), readBlob(after));

		if (change >= threshold) return { change, date };
	}

	return;
}
