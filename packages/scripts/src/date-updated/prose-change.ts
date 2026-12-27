const frontmatterPattern = /^---\n.*?\n---(?:\n|$)/s;

export function getProseWords(source: string) {
	const prose = source
		.replace(frontmatterPattern, '')
		.replaceAll(/<[^>]*>/g, ' ')
		.replaceAll(/\]\([^)\s]*\)/g, ' ')
		.toLowerCase();

	return prose.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

function countSharedWords(before: Array<string>, after: Array<string>) {
	let previousRow = new Uint32Array(after.length + 1);

	for (const word of before) {
		const row = new Uint32Array(after.length + 1);

		for (const [index, candidate] of after.entries()) {
			row[index + 1] =
				word === candidate
					? (previousRow[index] ?? 0) + 1
					: Math.max(previousRow[index + 1] ?? 0, row[index] ?? 0);
		}

		previousRow = row;
	}

	return previousRow.at(-1) ?? 0;
}

export function getProseChange(before: string, after: string) {
	const beforeWords = getProseWords(before);
	const afterWords = getProseWords(after);
	const longest = Math.max(beforeWords.length, afterWords.length);

	if (longest === 0) return 0;

	return 1 - countSharedWords(beforeWords, afterWords) / longest;
}
