import type { LngLat, MapMouseEvent } from 'maplibre-gl';
import type { FC } from 'react';

import { writeClipboard } from '@spectralcodex/shared/clipboard';
import { useCallback, useEffect, useState } from 'react';
import { Popup, useMap } from 'react-map-gl/maplibre';

import { getGoogleMapsUrl, getStreetViewUrl } from '#lib/google-maps.ts';

import '../../styles/context-menu.css';

const labels = {
	copy: 'Copy coordinates',
	googleMaps: 'Open in Google Maps',
	streetView: 'Open in Street View',
} as const;

const coordinatesPrecision = 6;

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
		const coordinatesText = `${String(coordinates.lat)}, ${String(coordinates.lng)}`;

		useEffect(() => {
			function handleKeyDown(event: KeyboardEvent) {
				if (event.key === 'Escape') onClose();
			}

			document.addEventListener('keydown', handleKeyDown);

			return () => {
				document.removeEventListener('keydown', handleKeyDown);
			};
		}, [onClose]);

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
					title={labels.copy}
					type="button"
				>
					{coordinatesText}
				</button>
				<ContextMenuLink
					href={getGoogleMapsUrl(coordinates)}
					label={labels.googleMaps}
					onClose={onClose}
				/>
				<ContextMenuLink
					href={getStreetViewUrl(coordinates)}
					label={labels.streetView}
					onClose={onClose}
				/>
			</Popup>
		);
	};

export const ContextMenuControl: FC = function ContextMenuControl() {
	const { current: map } = useMap();
	const [coordinates, setCoordinates] = useState<MenuCoordinates>();

	const close = useCallback(() => {
		setCoordinates(undefined);
	}, []);

	useEffect(() => {
		if (!map) return;

		function handleContextMenu({ lngLat }: MapMouseEvent) {
			setCoordinates(roundCoordinates(lngLat.wrap()));
		}

		map.on('contextmenu', handleContextMenu);
		map.on('movestart', close);

		return () => {
			map.off('contextmenu', handleContextMenu);
			map.off('movestart', close);
		};
	}, [close, map]);

	return coordinates ? <ContextMenu coordinates={coordinates} onClose={close} /> : undefined;
};
