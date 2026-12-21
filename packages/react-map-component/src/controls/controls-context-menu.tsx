import type { LngLat, MapMouseEvent, MapTouchEvent } from 'maplibre-gl';
import type { FC } from 'react';

import { writeClipboard } from '@spectralcodex/shared/clipboard';
import { useCallback, useEffect, useState } from 'react';
import { Popup, useMap } from 'react-map-gl/maplibre';

import { useOverlay } from '#controls/controls-overlay.ts';
import { useMapConfig } from '#lib/config.tsx';
import { getGoogleMapsUrl, getStreetViewUrl } from '#lib/google-maps.ts';

const coordinatesPrecision = 8;

function roundCoordinates({ lat, lng }: LngLat) {
	return {
		lat: Number(lat.toFixed(coordinatesPrecision)),
		lng: Number(lng.toFixed(coordinatesPrecision)),
	};
}

type MenuCoordinates = ReturnType<typeof roundCoordinates>;

const ContextMenuLink: FC<{ href: string; label: string; onClose: () => void }> =
	function ContextMenuLink({ href, label, onClose }) {
		return (
			<a
				className="map-context-menu-item"
				href={href}
				onClick={onClose}
				rel="noopener noreferrer"
				target="_blank"
			>
				{label}
			</a>
		);
	};

const ContextMenu: FC<{ coordinates: MenuCoordinates; onClose: () => void }> =
	function ContextMenu({ coordinates, onClose }) {
		const { messages } = useMapConfig();
		const coordinatesText = `${String(coordinates.lat)}, ${String(coordinates.lng)}`;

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
						onClose();
					}}
					title={messages.copyCoordinatesLabel}
					type="button"
				>
					{coordinatesText}
				</button>
				<ContextMenuLink
					href={getGoogleMapsUrl(coordinates)}
					label={messages.openGoogleMapsLabel}
					onClose={onClose}
				/>
				<ContextMenuLink
					href={getStreetViewUrl(coordinates)}
					label={messages.openStreetViewLabel}
					onClose={onClose}
				/>
			</Popup>
		);
	};

export const ContextMenuControl: FC = function ContextMenuControl() {
	const { current: map } = useMap();
	const [coordinates, setCoordinates] = useState<MenuCoordinates>();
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
			isLongPress = true;
			setCoordinates(roundCoordinates(lngLat.wrap()));
			open();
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
	}, [dismiss, map, open]);

	return isOpen && coordinates ? (
		<ContextMenu coordinates={coordinates} onClose={dismiss} />
	) : undefined;
};
