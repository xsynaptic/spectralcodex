import type { MissedViewsKey } from '@spectralcodex/react-map-component/missed-views';
import type { ClientDirective } from 'astro';

import { mapSyncEventName, mapViewAttribute } from '@spectralcodex/react-map-component/constants';
import { addMissedView } from '@spectralcodex/react-map-component/missed-views';
import { trackMap } from '@spectralcodex/react-map-component/track';

import {
	atlasFlagAttribute,
	atlasMapStylesheetAttribute,
	atlasMapStylesheetSelector,
	atlasPageAttribute,
} from '#lib/atlas/atlas-constants.ts';
import { isAtlasMapShown, readAtlasFlags } from '#lib/atlas/atlas-layout-factory.ts';

// Serialized into the `client:atlas` value; a directive takes one string
export interface AtlasDirectiveOptions {
	css: string;
	missedViewsKey: MissedViewsKey;
}

// Astro reruns a directive whenever a persisted island reconnects, which happens on every swap
const startedIslands = new WeakSet<HTMLElement>();

// Keeps MapLibre from loading before the mode is on, or under a hidden shell
// Astro bundles directives once at startup, so restart the dev server after changing this file or its imports
const atlasDirective: ClientDirective = (load, options, element) => {
	if (startedIslands.has(element)) return;

	startedIslands.add(element);

	const root = document.documentElement;
	const { css, missedViewsKey } = JSON.parse(options.value) as AtlasDirectiveOptions;

	function loadStylesheet() {
		// On every page swap, Astro briefly connects the new page's copy of this island before putting the existing one back, so this can run when the stylesheet is already loaded
		if (document.head.querySelector(atlasMapStylesheetSelector)) return;

		return new Promise<void>((resolve) => {
			const link = document.createElement('link');

			link.rel = 'stylesheet';
			link.href = css;
			link.toggleAttribute(atlasMapStylesheetAttribute, true);
			link.addEventListener('load', () => {
				resolve();
			});
			link.addEventListener('error', () => {
				resolve();
			});

			// Safari reloads a stylesheet when its link element is moved. Astro moves the map's shell on every page swap, so a link inside the shell would leave the map unstyled for a moment each time
			document.head.append(link);
		});
	}

	function recordView() {
		const viewKey = root.getAttribute(mapViewAttribute);

		if (viewKey) addMissedView(missedViewsKey, viewKey);
	}

	async function hydrate() {
		try {
			const [hydrateIsland] = await Promise.all([load(), loadStylesheet()]);

			await hydrateIsland();

			document.removeEventListener(mapSyncEventName, recordView);
		} catch (error) {
			trackMap({ data: { kind: 'hydrate' }, name: 'map-error' });

			throw error;
		}
	}

	const observer = new MutationObserver(hydrateWhenVisible);

	function hydrateWhenVisible() {
		if (!isAtlasMapShown(readAtlasFlags(root))) return;

		observer.disconnect();
		void hydrate();
	}

	observer.observe(root, {
		attributeFilter: [atlasFlagAttribute, atlasPageAttribute],
		attributes: true,
	});

	recordView();
	document.addEventListener(mapSyncEventName, recordView);

	hydrateWhenVisible();
};

export default atlasDirective;
