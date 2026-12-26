import type { ContentEntry } from '@xsynaptic/astro-scripts';

import { toValidationResult } from '@xsynaptic/astro-scripts';

type RegionParentIssue =
	| { chain: Array<string>; location: string; reason: 'cycle' }
	| { location: string; parent: string; reason: 'not-found' }
	| { location: string; reason: 'self' };

// A region `parent` must reference an existing region id, never itself, and never form a cycle
// A dangling parent silently detaches the region into its own root, corrupting ancestry, siblings, and cumulative counts
// A cycle drops every member out of the hierarchy's root-driven walk, so subtrees silently vanish from rollups
// fallow-ignore-next-line test-only-export -- The validator around it prints a report; the tests check the issues it collects
export function collectRegionsParentsIssues(entries: Array<ContentEntry>) {
	const { issues, parentById } = collectParentEdges(entries);

	return [...issues, ...collectCycleIssues(entries, parentById)];
}

export function validateRegionsParents(entries: Array<ContentEntry>) {
	const issues = collectRegionsParentsIssues(entries);

	return toValidationResult(
		issues.map((issue) => ({ message: formatIssue(issue) })),
		{
			fail: `Found ${String(issues.length)} region(s) with an invalid parent`,
			pass: `${String(entries.length)} region parents valid`,
		},
	);
}

// Walk each entry's parent chain; a return to the starting entry is a cycle, reported once per cycle
function collectCycleIssues(entries: Array<ContentEntry>, parentById: Map<string, string>) {
	const reportedCycles = new Set<string>();
	const issues: Array<RegionParentIssue> = [];

	for (const entry of entries) {
		const seen = new Set<string>([entry.id]);
		const chain = [entry.id];
		let current = parentById.get(entry.id);

		while (current !== undefined && !seen.has(current)) {
			seen.add(current);
			chain.push(current);
			current = parentById.get(current);
		}

		// Chains that merely lead into a cycle are skipped; the cycle members report it
		if (current !== entry.id) continue;

		const cycleKey = [...chain].toSorted((idA, idB) => idA.localeCompare(idB)).join('|');

		if (reportedCycles.has(cycleKey)) continue;

		reportedCycles.add(cycleKey);

		issues.push({
			chain: [...chain, entry.id],
			location: entry.filePath ?? entry.id,
			reason: 'cycle',
		});
	}

	return issues;
}

// Self edges are excluded so the cycle walk doesn't re-report them
function collectParentEdges(entries: Array<ContentEntry>) {
	const regionIds = new Set(entries.map((entry) => entry.id));
	const parentById = new Map<string, string>();
	const issues: Array<RegionParentIssue> = [];

	for (const entry of entries) {
		const parent = entry.data.parent;

		if (typeof parent !== 'string') continue;

		const location = entry.filePath ?? entry.id;

		if (parent === entry.id) {
			issues.push({ location, reason: 'self' });
		} else if (regionIds.has(parent)) {
			parentById.set(entry.id, parent);
		} else {
			issues.push({ location, parent, reason: 'not-found' });
		}
	}

	return { issues, parentById };
}

function formatIssue(issue: RegionParentIssue) {
	if (issue.reason === 'self') return `${issue.location}: parent references itself`;

	if (issue.reason === 'not-found') return `${issue.location}: parent "${issue.parent}" not found`;

	return `${issue.location}: parent chain forms a cycle (${issue.chain.join(' -> ')})`;
}
