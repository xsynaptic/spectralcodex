import { expect, test } from 'vitest';

import { requireUniqueIds } from '#raster-layers/edition-ids.ts';

test('rejects an id used twice and names it', () => {
	const editions = [{ id: 'taipei-1928' }, { id: 'keelung-1929' }, { id: 'taipei-1928' }];

	expect(() => {
		requireUniqueIds(editions);
	}).toThrow('taipei-1928');
});
