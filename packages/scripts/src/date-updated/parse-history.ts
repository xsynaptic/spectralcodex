export interface DayRevision {
	after: string;
	before: string;
	date: string;
}

interface FileChange extends DayRevision {
	newPath: string;
	oldPath: string;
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
