import { UserError } from '@xsynaptic/astro-scripts';

export function requireUniqueIds(editions: Array<{ id: string }>) {
	const seen = new Set<string>();

	for (const { id } of editions) {
		if (seen.has(id)) {
			throw new UserError(`Two editions are named "${id}"`, {
				detail: 'They would share one tile folder, so rename one before running this again',
			});
		}

		seen.add(id);
	}
}
