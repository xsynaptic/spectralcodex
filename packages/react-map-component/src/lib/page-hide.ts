import { useEffect, useEffectEvent } from 'react';

export function usePageHide(onPageHide: () => void) {
	const handlePageHide = useEffectEvent(onPageHide);

	useEffect(() => {
		function handleEvent() {
			handlePageHide();
		}

		addEventListener('pagehide', handleEvent);

		return () => {
			removeEventListener('pagehide', handleEvent);
		};
	}, []);
}
