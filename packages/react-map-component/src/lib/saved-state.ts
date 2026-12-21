import { readStorage, writeStorage } from '@spectralcodex/shared/storage';

const staleTimeMs = 2 * 60 * 60 * 1000;

export function writeSavedState(key: string, state: object) {
	writeStorage('sessionStorage', key, JSON.stringify({ ...state, timestamp: Date.now() }));
}

export function readSavedState<State extends object>(
	key: string,
): Partial<Record<keyof State, unknown>> | undefined {
	const raw = readStorage('sessionStorage', key);

	if (!raw) return;

	try {
		const state = (JSON.parse(raw) ?? {}) as Partial<Record<'timestamp' | keyof State, unknown>>;

		if (typeof state.timestamp !== 'number') return;

		return Date.now() - state.timestamp > staleTimeMs ? undefined : state;
	} catch {
		return;
	}
}
