import { formatCount, log, parseNumberOption } from '@xsynaptic/astro-scripts';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';

import { getFrontmatterDate, setDateUpdated } from '#date-updated/frontmatter.ts';
import {
	findLatestRewrite,
	getRepositoryPath,
	isExistingBlob,
	readBlobs,
	readHistory,
} from '#date-updated/history.ts';
import { runCommand } from '#shared/command.ts';

// The day after descriptions moved into the body, which reads as a rewrite of every entry it touched
const historyStart = '2026-05-06';

await runCommand({
	name: 'date-updated',
	options: {
		threshold: {
			default: '50',
			description: 'Percentage of the prose that must change in one day to count as an update',
			type: 'string',
		},
		write: {
			default: false,
			description: 'Write the dates into the entries instead of only listing them',
			type: 'boolean',
		},
	},
	async run({ paths, values }) {
		const threshold = parseNumberOption(values.threshold, 'threshold') / 100;
		const repositoryPath = getRepositoryPath(paths.contentDataPath);
		const history = [...readHistory(repositoryPath, paths.contentDataPath)]
			.filter(([file]) => file.endsWith('.mdx') && existsSync(path.join(repositoryPath, file)))
			.map(([file, revisions]) => ({
				file,
				revisions: revisions.filter(({ date }) => date >= historyStart),
			}));

		const hashes = new Set(
			history.flatMap(({ revisions }) =>
				revisions.flatMap(({ after, before }) => [after, before]).filter(isExistingBlob),
			),
		);
		const blobs = readBlobs(repositoryPath, [...hashes]);
		const readBlob = (hash: string) => blobs.get(hash) ?? '';
		let updatedCount = 0;

		for (const { file, revisions } of history) {
			const filePath = path.join(repositoryPath, file);
			const source = await fs.readFile(filePath, 'utf8');
			const dateCreated = getFrontmatterDate(source, 'dateCreated');

			if (!dateCreated) continue;

			const currentDate = getFrontmatterDate(source, 'dateUpdated') ?? dateCreated;
			const rewrite = findLatestRewrite(
				revisions.filter(({ date }) => date > currentDate),
				{ readBlob, threshold },
			);

			if (!rewrite) continue;

			updatedCount++;
			log.data([rewrite.date, `${String(Math.round(rewrite.change * 100))}%`, file].join('\t'));

			if (values.write) await fs.writeFile(filePath, setDateUpdated(source, rewrite.date));
		}

		log.info(
			`${formatCount(updatedCount)} of ${formatCount(history.length)} entries ${values.write ? 'updated' : 'would be updated; pass --write to apply'}`,
		);
	},
	summary: 'Set dateUpdated from git, to the latest day most of an entry’s prose changed',
	title: 'Date updated',
});
