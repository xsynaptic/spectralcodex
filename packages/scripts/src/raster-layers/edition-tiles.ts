import { existsSync, renameSync } from 'node:fs';
import fs from 'node:fs/promises';

async function removeFolder(folderPath: string) {
	await fs.rm(folderPath, { force: true, recursive: true });
}

export async function replaceTiles(
	editionPath: string,
	saveTiles: (folderPath: string) => Promise<void>,
) {
	const newPath = `${editionPath}.new`;
	const oldPath = `${editionPath}.old`;

	await removeFolder(newPath);
	await saveTiles(newPath);
	await removeFolder(oldPath);

	if (existsSync(editionPath)) renameSync(editionPath, oldPath);
	renameSync(newPath, editionPath);

	await removeFolder(oldPath);
}
