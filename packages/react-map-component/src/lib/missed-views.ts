import { mapMissedViewsStorageKeyPrefix } from '#lib/constants.ts';
import { createSavedState } from '#lib/saved-state.ts';

export interface MissedViewsKey {
	mapId?: string | undefined;
	scopeVersion?: string | undefined;
}

interface MissedViews {
	scopeVersion: string;
	viewKeys: Array<string>;
}

const savedMissedViews = createSavedState<MissedViews>({
	parse: ({ scopeVersion, viewKeys }) => {
		if (typeof scopeVersion !== 'string' || !Array.isArray(viewKeys)) return;

		return {
			scopeVersion,
			viewKeys: viewKeys.filter((viewKey: unknown) => typeof viewKey === 'string'),
		};
	},
	prefix: mapMissedViewsStorageKeyPrefix,
});

export function readMissedViewKeys({ mapId, scopeVersion }: MissedViewsKey): Array<string> {
	const saved = savedMissedViews.read(mapId);

	return saved && saved.scopeVersion === scopeVersion ? saved.viewKeys : [];
}

// The `client:atlas` directive is inlined into every page with the Atlas map, so it only lists the views and leaves the Scope rules to the map
export function addMissedView(key: MissedViewsKey, viewKey: string) {
	if (!key.scopeVersion) return;

	const viewKeys = readMissedViewKeys(key);

	if (viewKeys.at(-1) === viewKey) return;

	savedMissedViews.write(key.mapId, {
		scopeVersion: key.scopeVersion,
		viewKeys: [...viewKeys, viewKey],
	});
}

export function clearMissedViews({ mapId, scopeVersion }: MissedViewsKey) {
	if (scopeVersion) savedMissedViews.write(mapId, { scopeVersion, viewKeys: [] });
}
