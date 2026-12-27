export function getFrontmatterDate(source: string, field: 'dateCreated' | 'dateUpdated') {
	return new RegExp(String.raw`^${field}: (\d{4}-\d{2}-\d{2})$`, 'm').exec(source)?.[1];
}

export function setDateUpdated(source: string, date: string) {
	if (getFrontmatterDate(source, 'dateUpdated')) {
		return source.replace(/^dateUpdated: .*$/m, () => `dateUpdated: ${date}`);
	}

	return source.replace(/^dateCreated: .*$/m, (line) => `${line}\ndateUpdated: ${date}`);
}
