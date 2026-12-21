import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function writeFileAtomic(filePath: string, contents: string | Uint8Array) {
	const temporary = `${filePath}.${randomUUID()}.tmp`;

	await fs.mkdir(path.dirname(filePath), { recursive: true });
	await fs.writeFile(temporary, contents);
	await fs.rename(temporary, filePath);
}
