import { describe, expect, test } from 'vitest';

import { toReferenceIds } from '#shared/entries.ts';

describe('toReferenceIds', () => {
	test('extracts ids from reference objects', () => {
		const references = [
			{ collection: 'themes', id: 'ruins' },
			{ collection: 'themes', id: 'temples' },
		];

		expect(toReferenceIds(references)).toEqual(['ruins', 'temples']);
	});

	test('returns an empty array for anything that is not an array', () => {
		expect(toReferenceIds(undefined)).toEqual([]);
		expect(toReferenceIds('ruins')).toEqual([]);
		expect(toReferenceIds({ id: 'ruins' })).toEqual([]);
	});

	test('drops items without a string id', () => {
		const references = [{ id: 'ruins' }, { collection: 'themes' }, undefined, 42, { id: 7 }];

		expect(toReferenceIds(references)).toEqual(['ruins']);
	});
});
