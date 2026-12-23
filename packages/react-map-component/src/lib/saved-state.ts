import { readStorage, writeStorage } from '@spectralcodex/shared/storage';

const staleTimeMs = 2 * 60 * 60 * 1000;

type SavedFields<State> = Partial<Record<keyof State, unknown>>;

interface SavedStateOptions<State> {
	parse: (saved: SavedFields<State>) => State | undefined;
	prefix: string;
}

function readFields<State>(key: string): SavedFields<State> | undefined {
	const raw = readStorage('sessionStorage', key);

	if (!raw) return;

	try {
		const fields = (JSON.parse(raw) ?? {}) as SavedFields<State & { timestamp: number }>;

		if (typeof fields.timestamp !== 'number') return;

		return Date.now() - fields.timestamp > staleTimeMs ? undefined : fields;
	} catch {
		return;
	}
}

export function createSavedState<State extends object>({
	parse,
	prefix,
}: SavedStateOptions<State>) {
	return {
		read: (mapId: string | undefined) => {
			const fields = mapId ? readFields<State>(`${prefix}${mapId}`) : undefined;

			return fields ? parse(fields) : undefined;
		},
		write: (mapId: string | undefined, state: State) => {
			if (!mapId) return;

			writeStorage(
				'sessionStorage',
				`${prefix}${mapId}`,
				JSON.stringify({ ...state, timestamp: Date.now() }),
			);
		},
	};
}

export type SavedState<State extends object> = ReturnType<typeof createSavedState<State>>;
