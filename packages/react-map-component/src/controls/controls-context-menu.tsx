import type { Coordinates } from '@spectralcodex/shared/coordinates';
import type { MapMouseEvent, MapTouchEvent } from 'maplibre-gl';
import type { FC } from 'react';

import { writeClipboard } from '@spectralcodex/shared/clipboard';
import { formatCoordinates, roundCoordinate } from '@spectralcodex/shared/coordinates';
import { useCallback, useEffect, useState } from 'react';
import { Popup, useMap } from 'react-map-gl/maplibre';

import { useOverlay } from '#controls/controls-overlay.ts';
import { useMapConfig } from '#lib/config.tsx';
import { getGoogleMapsUrl, getStreetViewUrl } from '#lib/google-maps.ts';
import { useTrackMap } from '#lib/track-hook.ts';

const ContextMenuLink: FC<{ href: string; label: string; onClick: () => void }> =
	function ContextMenuLink({ href, label, onClick }) {
		return (
			<a
				className="map-context-menu-item"
				href={href}
				onClick={onClick}
				rel="noopener noreferrer"
				target="_blank"
			>
				{label}
			</a>
		);
	};

const ContextMenu: FC<{ coordinates: Coordinates; onClose: () => void }> = function ContextMenu({
	coordinates,
	onClose,
}) {
	const { messages } = useMapConfig();
	const trackMap = useTrackMap();
	const coordinatesText = formatCoordinates(coordinates);

	function finish(action: 'copy-coordinates' | 'google-maps' | 'street-view') {
		trackMap({ data: { action }, name: 'map-context-action' });
		onClose();
	}

	return (
		<Popup
			className="map-context-menu"
			closeButton={false}
			latitude={coordinates.lat}
			longitude={coordinates.lng}
			onClose={onClose}
		>
			<button
				className="map-context-menu-item"
				onClick={() => {
					void writeClipboard(coordinatesText);
					finish('copy-coordinates');
				}}
				title={messages.copyCoordinatesLabel}
				type="button"
			>
				{coordinatesText}
			</button>
			<ContextMenuLink
				href={getGoogleMapsUrl(coordinates)}
				label={messages.openGoogleMapsLabel}
				onClick={() => {
					finish('google-maps');
				}}
			/>
			<ContextMenuLink
				href={getStreetViewUrl(coordinates)}
				label={messages.openStreetViewLabel}
				onClick={() => {
					finish('street-view');
				}}
			/>
		</Popup>
	);
};

export const ContextMenuControl: FC = function ContextMenuControl() {
	const { current: map } = useMap();
	const [coordinates, setCoordinates] = useState<Coordinates>();
	const trackMap = useTrackMap();
	const { close, isOpen, open } = useOverlay('context-menu', { isClosedFromOutside: false });

	const dismiss = useCallback(() => {
		close('dismiss');
	}, [close]);

	useEffect(() => {
		if (!map) return;

		let isLongPress = false;

		function handleTouchStart() {
			isLongPress = false;
		}

		function handleTouchEnd({ originalEvent }: MapTouchEvent) {
			if (isLongPress) originalEvent.preventDefault();
		}

		function handleContextMenu({ lngLat }: MapMouseEvent) {
			const { lat, lng } = lngLat.wrap();

			isLongPress = true;
			setCoordinates({ lat: roundCoordinate(lat), lng: roundCoordinate(lng) });
			open();
			trackMap({ name: 'map-context-open' });
		}

		map.on('contextmenu', handleContextMenu);
		map.on('movestart', dismiss);
		map.on('touchstart', handleTouchStart);
		map.on('touchend', handleTouchEnd);

		return () => {
			map.off('contextmenu', handleContextMenu);
			map.off('movestart', dismiss);
			map.off('touchstart', handleTouchStart);
			map.off('touchend', handleTouchEnd);
		};
	}, [dismiss, map, open, trackMap]);

	return isOpen && coordinates ? (
		<ContextMenu coordinates={coordinates} onClose={dismiss} />
	) : undefined;
};
