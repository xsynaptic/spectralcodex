import { useCallback, useSyncExternalStore } from 'react';

import { useMeasuredValue } from '#lib/measured-value.ts';

function useDocumentListen(eventName: string) {
	return useCallback(
		(callback: () => void) => {
			document.addEventListener(eventName, callback);

			return () => {
				document.removeEventListener(eventName, callback);
			};
		},
		[eventName],
	);
}

export function useDocumentEventValue<Value>(
	eventName: string,
	getSnapshot: () => Value,
	serverValue: Value,
) {
	return useSyncExternalStore(useDocumentListen(eventName), getSnapshot, () => serverValue);
}

export function useDocumentEventMeasure<Value>(
	eventName: string,
	measure: () => Value,
	serverValue: Value,
) {
	return useMeasuredValue(useDocumentListen(eventName), measure, serverValue);
}
