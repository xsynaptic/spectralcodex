import { readSubprocess } from '@xsynaptic/astro-scripts';

export interface ListedEdition {
	photoDate: string;
	sheetId: string;
	// The year the map was made, which is the one its layer is filed under
	year: number;
}

// The list also holds 1:10,000 mountain sheets, whose numbers have seven digits and follow another grid
const rowPattern =
	/^\s*\d+\s+(?<sheetId>\d{8})\s+\S.*?\s+\d+\s+5000\s+(?<photoDate>\d+-\d\d-\d\d)\s+(?<productionDate>\d+-\d\d-\d\d)\s+TWD/;

function getYear(rocDate: string) {
	return Number(rocDate.split('-', 1)[0]);
}

function toIsoDate(rocDate: string) {
	const monthAndDay = rocDate.split('-').slice(1);

	return [getYear(rocDate) + 1911, ...monthAndDay].join('-');
}

function parseSheetList(text: string) {
	const editions: Array<ListedEdition> = [];

	for (const line of text.split('\n')) {
		const groups = rowPattern.exec(line)?.groups;

		if (!groups?.sheetId || !groups.photoDate || !groups.productionDate) continue;

		editions.push({
			photoDate: toIsoDate(groups.photoDate),
			sheetId: groups.sheetId,
			year: getYear(groups.productionDate),
		});
	}

	return editions;
}

export async function readSheetList(pdfPath: string, signal: AbortSignal) {
	const { stdout } = await readSubprocess(['pdftotext', '-layout', pdfPath, '-'], { signal });

	return parseSheetList(stdout);
}
