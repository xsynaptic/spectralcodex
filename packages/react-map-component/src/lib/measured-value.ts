import { useMemo, useSyncExternalStore } from 'react';

type MeasureListen = (onEvent: () => void) => () => void;

function createMeasuredStore<Value>(listen: MeasureListen, measure: () => Value) {
	let measured: undefined | { value: Value };

	function remeasure() {
		measured = { value: measure() };

		return measured.value;
	}

	function getSnapshot() {
		if (!measured) return remeasure();

		return measured.value;
	}

	function subscribe(onChange: () => void) {
		remeasure();

		return listen(() => {
			remeasure();
			onChange();
		});
	}

	return { getSnapshot, subscribe };
}

export function useMeasuredValue<Value>(
	listen: MeasureListen,
	measure: () => Value,
	serverValue: Value,
) {
	const store = useMemo(() => createMeasuredStore(listen, measure), [listen, measure]);

	return useSyncExternalStore(store.subscribe, store.getSnapshot, () => serverValue);
}
