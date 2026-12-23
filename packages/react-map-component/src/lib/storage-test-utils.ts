import { vi } from 'vitest';

export function stubStorage(entries: Record<string, string> = {}) {
	const items = new Map(Object.entries(entries));

	vi.stubGlobal('sessionStorage', {
		getItem: (key: string) => items.get(key),
		setItem: (key: string, value: string) => {
			items.set(key, value);
		},
	});

	return items;
}

export function stubBlockedStorage() {
	vi.stubGlobal('sessionStorage', {
		getItem: () => {
			throw new Error('blocked');
		},
		setItem: () => {
			throw new Error('blocked');
		},
	});
}

export function storeSavedFields(key: string, fields: object) {
	sessionStorage.setItem(key, JSON.stringify({ ...fields, timestamp: Date.now() }));
}
