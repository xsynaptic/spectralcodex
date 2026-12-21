export async function writeClipboard(value: string, onCopied?: () => void) {
	try {
		await navigator.clipboard.writeText(value);
	} catch (error) {
		console.warn('[Clipboard] Could not copy:', error);
		return;
	}

	onCopied?.();
}
