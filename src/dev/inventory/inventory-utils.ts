export function getSectionId(title: string) {
	return title.toLowerCase().replaceAll(/\s+/g, '-');
}

export const captionClass = 'font-mono text-xs text-primary-500 dark:text-primary-400';
