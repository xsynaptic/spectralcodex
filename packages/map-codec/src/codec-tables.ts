import { LocationStatusEnum } from '@spectralcodex/shared/map';

import { coded, field, getFieldKeys, keysOf, plain, withFallback } from '#codec-fields.ts';
import { LocationStatusNumericMapping } from '#map-codes.ts';

export const sourceFields = {
	backlinks: plain('c'),
	chunkKey: plain('k'),
	entryQuality: withFallback('f', 1),
	hasImage: withFallback('n', false),
	id: plain('i'),
	objective: plain('o'),
	outlier: plain('l'),
	pointTitle: plain('q'),
	pointTitleMultilingual: plain('m'),
	precision: plain('p'),
	rating: plain('r'),
	regionOrdinals: plain('b'),
	status: coded('s', LocationStatusNumericMapping, LocationStatusEnum.Unknown),
	themeIndices: plain('h'),
	title: plain('t'),
	titleMultilingual: plain('v'),
};

export const popupFields = {
	description: plain('d'),
	id: plain('i'),
	own: plain('z'),
	ownTitle: plain('o'),
	ownTitleMultilingualLang: plain('b'),
	ownTitleMultilingualValue: plain('u'),
	popupImageSources: field('y', {
		decode: (sources: Array<[string, number]> | undefined) =>
			sources?.map(([path, width]) => ({ path, width })),
		encode: (sources: Array<{ path: string; width: number }> | undefined) =>
			sources?.map(({ path, width }): [string, number] => [path, width]),
	}),
	title: plain('t'),
	titleMultilingualLang: plain('a'),
	titleMultilingualValue: plain('v'),
};

export const geometryKey = 'g';

export const mapSourceKeys = { ...getFieldKeys(sourceFields), geometry: geometryKey } as const;
export const mapPopupKeys = getFieldKeys(popupFields);

function pickByNames<Names extends string>(names: ReadonlyArray<Names>) {
	return function pick<Properties extends object>(properties: Properties) {
		const picked: Record<string, unknown> = {};

		for (const name of names) {
			const value = (properties as Record<string, unknown>)[name];

			if (value !== undefined) picked[name] = value;
		}

		return picked as Pick<Properties, Extract<keyof Properties, Names>>;
	};
}

export const pickMapSourceProperties = pickByNames([...keysOf(sourceFields), 'url'] as const);
export const pickMapPopupProperties = pickByNames(keysOf(popupFields));
