import type { FC, ReactNode, RefObject } from 'react';
import type { ControlPosition, MapRef } from 'react-map-gl/maplibre';

import { useEffect, useId, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';

import type { RasterLayer, RasterPhoto } from '#data/data-raster.ts';

import { ControlButton } from '#controls/controls-button.tsx';
import { CustomControlPortal } from '#controls/controls-custom.tsx';
import { useOverlay } from '#controls/controls-overlay.ts';
import { ControlPanel } from '#controls/controls-panel.tsx';
import { useRasterCenter, useRasterLayers } from '#data/data-raster.ts';
import { useMapConfig } from '#lib/config.tsx';
import { MapIconClose } from '#lib/icons.tsx';
import { getMinMapZoom, MapSourceRaster } from '#source/source-raster.tsx';

import '../../styles/raster.css';

const labels = {
	blank: 'Nothing at the center of the view.',
	button: 'Old maps and aerial photos',
	buttonOn: 'Old maps and aerial photos, showing',
	empty: 'Nothing available here.',
	layers: 'Layer',
	looking: 'Checking the center of the view…',
	lookupFailed: 'Could not look up this place.',
	nearest: 'Nearest to',
	off: 'Off',
	opacity: 'Opacity',
	partial: 'Covers part of this view',
	photos: 'Photo',
	years: 'Year',
	zoomIn: 'Zoom in to see this layer.',
} as const;

function readView(map: MapRef | undefined) {
	if (!map) return { bounds: '', position: '', zoom: 0 };

	const zoom = map.getZoom();
	const { lat, lng } = map.getCenter();
	const position = new URLSearchParams({
		latitude: String(lat),
		longitude: String(lng),
		zoom: String(zoom),
	});

	return {
		bounds: map.getBounds().toArray().flat().join(','),
		position: position.toString(),
		zoom,
	};
}

function useSettledView() {
	const { current: map } = useMap();
	const [view, setView] = useState(() => readView(map));

	useEffect(() => {
		if (!map) return;

		function handleMoveEnd() {
			setView(readView(map));
		}

		map.on('moveend', handleMoveEnd);

		return () => {
			map.off('moveend', handleMoveEnd);
		};
	}, [map]);

	return view;
}

function pickLayer(layers: Array<RasterLayer>, layerId: string | undefined) {
	return layers.find(({ id }) => id === layerId) ?? layers[0];
}

function useRasterPanel(url: string, isOpen: boolean) {
	const [isOn, setIsOn] = useState(false);
	const [layerId, setLayerId] = useState<string>();
	const [opacity, setOpacity] = useState(1);
	const [topId, setTopId] = useState<string>();
	const [year, setYear] = useState<number>();
	const { bounds, position, zoom } = useSettledView();
	const lookup = useRasterLayers(url, { bounds, isEnabled: isOpen || isOn, year });
	const layers = lookup.data ?? [];
	const layer = pickLayer(layers, layerId);
	const oldestYear = layer?.years[0]?.year;
	const isTooFarOut = layer !== undefined && zoom < getMinMapZoom(layer);

	if (year === undefined && oldestYear !== undefined) setYear(oldestYear);

	return {
		isOn,
		isTooFarOut,
		layer,
		layers,
		lookup,
		opacity,
		position,
		setIsOn,
		setLayerId,
		setOpacity,
		setTopId,
		setYear,
		topId,
		year,
	};
}

type RasterPanelState = ReturnType<typeof useRasterPanel>;

function getNotice({ isOn, isTooFarOut, layer, lookup }: RasterPanelState) {
	if (lookup.isError) return labels.lookupFailed;
	if (!layer) return labels.empty;
	if (isOn && isTooFarOut) return labels.zoomIn;

	return;
}

function getCenterNotice(
	{ data: photos, isError }: ReturnType<typeof useRasterCenter>,
	{ year: chosenYear, years }: { year: number | undefined; years: RasterLayer['years'] },
) {
	if (isError) return labels.lookupFailed;
	if (!photos) return labels.looking;

	const [photo, ...others] = photos;

	if (!photo) return labels.blank;

	const title = others.length > 0 ? '' : photo.note;

	if (photo.year === chosenYear) return title;

	const chosen = years.find(({ year }) => year === chosenYear);

	return `${labels.nearest} ${chosen?.label ?? String(chosenYear)}: ${title}`;
}

const RasterChoice: FC<{
	icon?: ReactNode;
	isPartial?: boolean;
	isSelected: boolean;
	label: string;
	onChoose: () => void;
	tooltip?: string | undefined;
}> = function RasterChoice({ icon, isPartial = false, isSelected, label, onChoose, tooltip }) {
	return (
		<button
			aria-label={icon ? label : undefined}
			aria-pressed={isSelected}
			className="map-raster-choice"
			data-partial={isPartial ? '' : undefined}
			onClick={onChoose}
			title={icon ? label : tooltip}
			type="button"
		>
			{icon ? (
				<svg aria-hidden="true" className="map-raster-choice-icon" viewBox="0 0 24 24">
					{icon}
				</svg>
			) : (
				label
			)}
		</button>
	);
};

const RasterLayerChoices: FC<{ panel: RasterPanelState }> = function RasterLayerChoices({ panel }) {
	return (
		<div aria-label={labels.layers} className="map-raster-choices" role="group">
			{panel.layers.map(({ id, label, tooltip }) => (
				<RasterChoice
					isSelected={panel.isOn && id === panel.layer?.id}
					key={id}
					label={label}
					onChoose={() => {
						panel.setIsOn(true);
						panel.setLayerId(id);
					}}
					tooltip={tooltip}
				/>
			))}
			<RasterChoice
				icon={<MapIconClose />}
				isSelected={!panel.isOn}
				label={labels.off}
				onChoose={() => {
					panel.setIsOn(false);
				}}
			/>
		</div>
	);
};

const RasterPhotoChoices: FC<{ panel: RasterPanelState; photos: Array<RasterPhoto> }> =
	function RasterPhotoChoices({ panel, photos }) {
		const top = photos.find(({ id }) => id === panel.topId) ?? photos[0];

		return (
			<div aria-label={labels.photos} className="map-raster-choices" role="group">
				{photos.map(({ id, note }) => (
					<RasterChoice
						isSelected={id === top?.id}
						key={id}
						label={note}
						onChoose={() => {
							panel.setTopId(id);
						}}
						tooltip={id}
					/>
				))}
			</div>
		);
	};

const RasterLayerOptions: FC<{ layer: RasterLayer; panel: RasterPanelState }> =
	function RasterLayerOptions({ layer, panel }) {
		const { lookup, position } = panel;
		const center = useRasterCenter(
			lookup.isPlaceholderData ? undefined : layer.centerUrl,
			position,
		);
		const isChosenYearListed = layer.years.some(({ year }) => year === panel.year);
		const shownYear = isChosenYearListed ? panel.year : center.data?.[0]?.year;

		return (
			<>
				<div aria-label={labels.years} className="map-raster-choices" role="group">
					{layer.years.map(({ isPartial, label, year }) => (
						<RasterChoice
							isPartial={isPartial}
							isSelected={year === shownYear}
							key={year}
							label={label}
							onChoose={() => {
								panel.setYear(year);
							}}
							tooltip={isPartial ? labels.partial : undefined}
						/>
					))}
				</div>
				<p className="map-raster-notice" role="status">
					{getCenterNotice(center, { year: panel.year, years: layer.years })}
				</p>
				{center.data && center.data.length > 1 ? (
					<RasterPhotoChoices panel={panel} photos={center.data} />
				) : undefined}
				<label className="map-raster-opacity">
					{labels.opacity}
					<input
						max={1}
						min={0}
						onChange={(event) => {
							panel.setOpacity(event.currentTarget.valueAsNumber);
						}}
						step={0.05}
						type="range"
						value={panel.opacity}
					/>
				</label>
			</>
		);
	};

const RasterPanel: FC<{
	id: string;
	openerRef: RefObject<HTMLButtonElement | null>;
	panel: RasterPanelState;
	ref: RefObject<HTMLDivElement | null>;
}> = function RasterPanel({ id, openerRef, panel, ref }) {
	return (
		<ControlPanel className="map-raster-panel" id={id} openerRef={openerRef} ref={ref}>
			{panel.layer ? <RasterLayerChoices panel={panel} /> : undefined}
			{panel.layer && panel.isOn && !panel.isTooFarOut ? (
				<RasterLayerOptions layer={panel.layer} panel={panel} />
			) : undefined}
			<p className="map-raster-notice" role="status">
				{getNotice(panel)}
			</p>
		</ControlPanel>
	);
};

const RasterIcon: FC = function RasterIcon() {
	return (
		<path
			d="M4 5h16v14H4zM4 16l4.5-5l3.5 4l2.5-2.5L20 17M15.5 9h.01"
			fill="none"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="2"
		/>
	);
};

const RasterLayersControl: FC<{ position: ControlPosition; url: string }> =
	function RasterLayersControl({ position, url }) {
		const panelId = useId();
		const { close, isOpen, open, openerRef, overlayRef } = useOverlay('raster', {
			isClosedFromOutside: false,
		});
		const panel = useRasterPanel(url, isOpen);
		const { isOn, layer, lookup, opacity, topId } = panel;

		return (
			<>
				<CustomControlPortal position={position}>
					<ControlButton
						aria-controls={panelId}
						aria-expanded={isOpen}
						className="map-ctrl-raster"
						icon={<RasterIcon />}
						isIndicatorActive={isOn}
						label={isOn ? labels.buttonOn : labels.button}
						onClick={(event) => {
							if (isOpen) {
								close(event.detail === 0 ? 'keyboard' : 'pointer');
								return;
							}

							panel.setIsOn(true);
							open();
						}}
						ref={openerRef}
					/>
				</CustomControlPortal>
				{isOpen && !lookup.isPending ? (
					<RasterPanel id={panelId} openerRef={openerRef} panel={panel} ref={overlayRef} />
				) : undefined}
				{isOn && layer ? (
					<MapSourceRaster layer={layer} opacity={opacity} topId={topId} />
				) : undefined}
			</>
		);
	};

export const RasterControl: FC<{ position: ControlPosition }> = function RasterControl({
	position,
}) {
	const { rasterLayersUrl } = useMapConfig();

	return rasterLayersUrl ? (
		<RasterLayersControl position={position} url={rasterLayersUrl} />
	) : undefined;
};
