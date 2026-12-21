import { expect, test } from 'vitest';

import { parsePhotos } from '#raster-layers/photo-catalog.ts';

function getLayer({
	lower = '121.4 24.9',
	name,
	title,
	upper = '121.6 25.1',
}: {
	lower?: string;
	name: string;
	title: string;
	upper?: string;
}) {
	const template = ['https://tiles.test/', name, '-png-{TileMatrix}-{TileCol}-{TileRow}'].join('');

	return `<Layer>
		<ows:Title>${title}</ows:Title>
		<ows:Identifier>${name}</ows:Identifier>
		<ows:LowerCorner>${lower}</ows:LowerCorner>
		<ows:UpperCorner>${upper}</ows:UpperCorner>
		<ResourceURL format="image/png" resourceType="tile" template="${template}"/>
	</Layer>`;
}

test('keeps dated photos, and leaves out maps, index maps, coloured copies and undated photos', () => {
	const capabilities = [
		{ name: 'Taipei_aerialphoto_1968', title: '臺北市舊航照影像(1968)' },
		{ name: 'Fuli_1970s', title: '富里舊航照' },
		{ name: 'Taoyuan_2W8G', title: '桃園地區舊航照' },
		{ name: 'Taipei_aerialphoto_1944c', title: '美軍航照影像(1944)涵蓋圖' },
		{ name: 'Hualien_aerialphoto_1948_AI', title: '花蓮光復鄉舊航照影像AI上色(1948)' },
		{ name: 'JM25K_1944', title: '1944-日治地形圖(航照修正版)-1:25,000' },
		{ name: 'Taipei_1895', title: '臺北及大稻埕、艋舺略圖(1895)' },
	]
		.map((layer) => getLayer(layer))
		.join('');

	expect(
		parsePhotos(capabilities).map(({ note, year, yearLabel }) => [year, yearLabel, note]),
	).toEqual([
		[1968, '1968', '臺北市舊航照影像(1968)'],
		[1970, '1970s', '富里舊航照, listed as 1970s'],
	]);
});

test('reads the tile address, and puts swapped corners in order', () => {
	const capabilities = getLayer({
		lower: '121.4 25.1',
		name: 'Taipei_aerialphoto_1963',
		title: '臺北市舊航照影像(1963)',
		upper: '121.6 24.9',
	});

	expect(parsePhotos(capabilities)).toMatchObject([
		{
			bounds: [121.4, 24.9, 121.6, 25.1],
			tileSet: 'https://tiles.test/Taipei_aerialphoto_1963-png',
		},
	]);
});
