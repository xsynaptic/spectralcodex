import { hashShortLength } from '@spectralcodex/shared/constants';
import { hash } from 'ohash';

export function hashMapPayloads(payloads: ReadonlyMap<string, string>): string {
	return hash(
		[...payloads].toSorted(([firstId], [secondId]) => firstId.localeCompare(secondId)),
	).slice(0, hashShortLength);
}
