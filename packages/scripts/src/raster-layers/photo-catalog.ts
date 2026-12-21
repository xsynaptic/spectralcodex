import type { Bounds } from '@spectralcodex/shared/map-tiles';

import { UserError } from '@xsynaptic/astro-scripts';

export interface Photo {
	bounds: Bounds;
	id: string;
	note: string;
	tileSet: string;
	year: number;
	yearLabel: string;
}

const photoPattern = /航照|航拍|空照|正射影像|衛星影像/;
const nonPhotoPattern = /AI|涵蓋圖|地形圖/;

const yearPattern = /(?:19|20)\d\d/;
const decadePattern = /\d{3}0(?:年代|s)/;
const tilePositionTemplate = '-{TileMatrix}-{TileCol}-{TileRow}';

const correctedYears: Record<string, number> = { Xindian_1947: 1947 };

const tainanBounds: Bounds = [119.98, 22.8, 120.6, 23.55];

const correctedBounds: Record<string, Bounds> = {
	aerialimages_1947: tainanBounds,
	aerialimages_1970: tainanBounds,
	airphoto_bajhang_river: tainanBounds,
	airphoto_yanshuei_river: tainanBounds,
	airphoto_zengwun_river: tainanBounds,
	airphoto_zhuoshuei_river: [120.1, 23.65, 120.7, 24],
};

function getText(layer: string, tag: string) {
	return new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(layer)?.[1]?.trim() ?? '';
}

function getBounds(layer: string): Bounds {
	const corners = ['ows:LowerCorner', 'ows:UpperCorner'].map((tag) =>
		getText(layer, tag).split(' ').map(Number),
	);
	const longitudes = corners.map(([longitude]) => longitude ?? NaN);
	const latitudes = corners.map(([, latitude]) => latitude ?? NaN);

	return [
		Math.min(...longitudes),
		Math.min(...latitudes),
		Math.max(...longitudes),
		Math.max(...latitudes),
	];
}

function getTileSet(layer: string) {
	const template = /<ResourceURL[^>]* template="([^"]*)"/.exec(layer)?.[1] ?? '';

	if (!template.endsWith(tilePositionTemplate)) {
		throw new UserError(`Unexpected tile address in the catalogue: ${template}`);
	}

	return template.slice(0, -tilePositionTemplate.length);
}

function getYear(name: string, title: string) {
	const match = yearPattern.exec(title) ?? yearPattern.exec(name);

	return correctedYears[name] ?? Number(match?.[0]);
}

function getNote(title: string, yearLabel: string) {
	return title.includes(yearLabel.slice(0, 4)) ? title : `${title}, listed as ${yearLabel}`;
}

function isPhoto(title: string) {
	return photoPattern.test(title) && !nonPhotoPattern.test(title);
}

export function parsePhotos(capabilities: string) {
	const photos: Array<Photo> = [];

	for (const layer of capabilities.split('<Layer>').slice(1)) {
		const name = getText(layer, 'ows:Identifier');
		const title = getText(layer, 'ows:Title');
		const year = getYear(name, title);

		if (!year || !isPhoto(title)) continue;

		const isDecade = decadePattern.test(`${title} ${name}`);
		const yearLabel = isDecade ? `${String(year)}s` : String(year);

		photos.push({
			bounds: correctedBounds[name] ?? getBounds(layer),
			id: name.toLowerCase().replaceAll('_', '-'),
			note: getNote(title, yearLabel),
			tileSet: getTileSet(layer),
			year,
			yearLabel,
		});
	}

	return photos;
}
