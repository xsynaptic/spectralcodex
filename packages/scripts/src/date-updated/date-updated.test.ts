import { describe, expect, test } from 'vitest';

import { setDateUpdated } from '#date-updated/frontmatter.ts';
import { findLatestRewrite } from '#date-updated/history.ts';
import { parseHistory } from '#date-updated/parse-history.ts';
import { getProseChange } from '#date-updated/prose-change.ts';

const missing = '0'.repeat(40);

function getLog(...commits: Array<[date: string, ...changes: Array<string>]>) {
	return commits.map(([date, ...changes]) => [`commit:${date}`, ...changes].join('\0')).join('\0');
}

describe('getProseChange', () => {
	test('ignores frontmatter, links, images, and formatting', () => {
		const before = '---\ntitle: Old\n---\n\nA *theater* in Yizhu, Chiayi.';
		const after =
			'---\ntitle: New\nrating: 3\n---\n\n<Img src="a.jpg" />\n\nA _theater_ in <Link id="yizhu">Yizhu</Link>, [Chiayi](https://example.com).';

		expect(getProseChange(before, after)).toBe(0);
	});

	test('registers additions and cuts alike', () => {
		expect(getProseChange('one two', 'one two three four')).toBe(0.5);
		expect(getProseChange('one two three four', 'one two')).toBe(0.5);
	});

	test('a first body is a complete change and two empty bodies are none', () => {
		expect(getProseChange('---\ntitle: A\n---\n', '---\ntitle: A\n---\n\nText')).toBe(1);
		expect(getProseChange('---\ntitle: A\n---\n', '---\ntitle: B\n---\n')).toBe(0);
	});
});

describe('parseHistory', () => {
	test('merges the commits of one day into its first and last state', () => {
		const output = getLog(
			['2026-06-02', ':100644 100644 b c M', 'a.mdx'],
			['2026-06-02', ':100644 100644 a b M', 'a.mdx'],
			['2026-06-01', `:000000 100644 ${missing} a A`, 'a.mdx'],
		);

		expect(parseHistory(output).get('a.mdx')).toEqual([
			{ after: 'c', before: 'a', date: '2026-06-02' },
			{ after: 'a', before: missing, date: '2026-06-01' },
		]);
	});

	test('follows an entry through its renames', () => {
		const output = getLog(
			['2026-06-03', ':100644 100644 b b R100', 'second.mdx', 'third.mdx'],
			['2026-06-02', ':100644 100644 a b R090', 'first.mdx', 'second.mdx'],
			['2026-06-01', `:000000 100644 ${missing} a A`, 'first.mdx'],
		);

		expect([...parseHistory(output).keys()]).toEqual(['third.mdx']);
		expect(parseHistory(output).get('third.mdx')).toHaveLength(3);
	});
});

describe('findLatestRewrite', () => {
	const blobs: Record<string, string> = {
		long: 'one two three four',
		longer: 'one two three four five',
		short: 'one',
	};
	const options = { readBlob: (hash: string) => blobs[hash] ?? '', threshold: 0.5 };

	test('passes over a later small edit to the rewrite before it', () => {
		const revisions = [
			{ after: 'longer', before: 'long', date: '2026-06-03' },
			{ after: 'long', before: 'short', date: '2026-06-02' },
		];

		expect(findLatestRewrite(revisions, options)).toEqual({ change: 0.75, date: '2026-06-02' });
	});

	test('does not count the day an entry was added', () => {
		const revisions = [{ after: 'long', before: missing, date: '2026-06-01' }];

		expect(findLatestRewrite(revisions, options)).toBeUndefined();
	});
});

test('setDateUpdated replaces a date in place or adds one after dateCreated', () => {
	const source = '---\ndateCreated: 2024-01-01\nrating: 1\n---\n';
	const updated = '---\ndateCreated: 2024-01-01\ndateUpdated: 2026-06-01\nrating: 1\n---\n';

	expect(setDateUpdated(source, '2026-06-01')).toBe(updated);
	expect(setDateUpdated(updated, '2026-07-01')).toBe(updated.replace('2026-06-01', '2026-07-01'));
});
