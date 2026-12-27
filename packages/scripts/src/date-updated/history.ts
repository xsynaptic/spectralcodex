import { spawnSync } from 'node:child_process';

import { getProseChange } from '#date-updated/prose-change.ts';

export interface DayRevision {
	after: string;
	before: string;
	date: string;
}

interface FileChange extends DayRevision {
	newPath: string;
	oldPath: string;
}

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

function parseChange(header: string, paths: Iterator<string, undefined>) {
	const [before = '', after = '', status = ''] = header.split(' ').slice(2);
	const oldPath = paths.next().value ?? '';
	const newPath = status.startsWith('R') ? (paths.next().value ?? '') : oldPath;

	return { after, before, newPath, oldPath };
}

function parseChanges(output: string) {
	const changes: Array<FileChange> = [];
	const tokens = output
		.split('\0')
		.map((token) => token.trim())
		.values();
	let date = '';

	for (const token of tokens) {
		if (token.startsWith('commit:')) date = token.slice('commit:'.length);
		if (token.startsWith(':')) changes.push({ date, ...parseChange(token, tokens) });
	}

	return changes;
}

export function parseHistory(output: string) {
	const revisionsByPath = new Map<string, Array<DayRevision>>();
	const currentPathByHistoricalPath = new Map<string, string>();

	for (const { after, before, date, newPath, oldPath } of parseChanges(output)) {
		const currentPath = currentPathByHistoricalPath.get(newPath) ?? newPath;

		if (newPath !== oldPath) {
			currentPathByHistoricalPath.delete(newPath);
			currentPathByHistoricalPath.set(oldPath, currentPath);
		}

		const revisions = revisionsByPath.get(currentPath) ?? [];
		const latest = revisions.at(-1);

		if (latest?.date === date) latest.before = before;
		else revisions.push({ after, before, date });

		revisionsByPath.set(currentPath, revisions);
	}

	return revisionsByPath;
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
