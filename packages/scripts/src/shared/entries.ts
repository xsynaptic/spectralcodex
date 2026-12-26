// References are stored as `{id, collection}`; non-reference input reads as empty, like an absent field
export function toReferenceIds(value: unknown): Array<string> {
	if (!Array.isArray(value)) return [];

	const ids: Array<string> = [];

	// Array.isArray narrows unknown to any[], which defeats the checks below
	for (const item of value as Array<unknown>) {
		if (item === null || typeof item !== 'object') continue;

		const { id } = item as { id?: unknown };

		if (typeof id === 'string') ids.push(id);
	}

	return ids;
}
