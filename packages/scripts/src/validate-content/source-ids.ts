import type { ContentEntry } from '@xsynaptic/astro-scripts';

import { toValidationResult } from '@xsynaptic/astro-scripts';

interface SourceIdIssue {
	id: string;
	location: string;
}

// Longform sources (inline objects) describe a resource with no entry of its own and are skipped
// fallow-ignore-next-line test-only-export -- The validator around it prints a report; the tests check the issues it collects
export function collectSourceIdIssues(
	entries: Array<ContentEntry>,
	resourceEntries: Array<ContentEntry>,
) {
	const validIds = new Set(resourceEntries.map((entry) => entry.id));

	const issues: Array<SourceIdIssue> = [];

	for (const entry of entries) {
		const sources = (entry.data.sources as Array<object | string> | undefined) ?? [];

		for (const source of sources) {
			if (typeof source === 'string' && !validIds.has(source)) {
				issues.push({ id: source, location: entry.filePath ?? entry.id });
			}
		}
	}

	return issues;
}

export function validateSourceIds(
	entries: Array<ContentEntry>,
	resourceEntries: Array<ContentEntry>,
) {
	const issues = collectSourceIdIssues(entries, resourceEntries);

	return toValidationResult(
		issues.map(({ id, location }) => ({ message: `${location}: unknown source ID "${id}"` })),
		{
			fail: `Found ${String(issues.length)} broken source ID(s)`,
			pass: 'Source IDs valid',
		},
	);
}
