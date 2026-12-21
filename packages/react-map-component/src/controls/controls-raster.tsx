import type { FC, RefObject } from 'react';
import type { ControlPosition, MapRef } from 'react-map-gl/maplibre';

import { useEffect, useId, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';

import type { RasterLayer } from '#data/data-raster.ts';

import { ControlButton } from '#controls/controls-button.tsx';
import { CustomControlPortal } from '#controls/controls-custom.tsx';
import { useOverlay } from '#controls/controls-overlay.ts';
import { ControlPanel } from '#controls/controls-panel.tsx';
import { useRasterLayers } from '#data/data-raster.ts';
import { useMapConfig } from '#lib/config.tsx';
import { getMinMapZoom, MapSourceRaster, useHasFailedTiles } from '#source/source-raster.tsx';

import '../../styles/raster.css';

const labels = {
	button: 'Old maps and aerial photos',
	buttonOn: 'Old maps and aerial photos, showing',
	empty: 'Nothing available here.',
	layers: 'Layer',
	lookupFailed: 'Could not look up this place.',
	off: 'Off',
	opacity: 'Opacity',
	partial: 'Covers part of this view',
	tilesFailed: 'Some tiles did not load. Trying again shortly.',
	years: 'Year',
	zoomIn: 'Zoom in to see this layer.',
} as const;

function readView(map: MapRef | undefined) {
	if (!map) return { bounds: '', zoom: 0 };

	return { bounds: map.getBounds().toArray().flat().join(','), zoom: map.getZoom() };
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
	const [year, setYear] = useState<number>();
	const { bounds, zoom } = useSettledView();
	const lookup = useRasterLayers(url, { bounds, isEnabled: isOpen || isOn, year });
	const layers = lookup.data ?? [];
	const layer = pickLayer(layers, layerId);
	const oldestYear = layer?.years[0]?.year;
	const isFailed = useHasFailedTiles(layer?.tileUrl);

	if (year === undefined && oldestYear !== undefined) setYear(oldestYear);

	return {
		isFailed,
		isOn,
		layer,
		layers,
		lookup,
		opacity,
		setIsOn,
		setLayerId,
		setOpacity,
		setYear,
		year,
		zoom,
	};
}

type RasterPanelState = ReturnType<typeof useRasterPanel>;

function getCenterText(shownYear: number | undefined, year: number | undefined) {
	if (shownYear === undefined || year === undefined) return;
	if (shownYear === year) return `Showing ${String(year)} here.`;

	return `No ${String(year)} here, showing ${String(shownYear)}.`;
}

function getNotice({ isFailed, isOn, layer, lookup, year, zoom }: RasterPanelState) {
	if (lookup.isPending) return;
	if (lookup.isError) return labels.lookupFailed;
	if (!layer) return labels.empty;
	if (!isOn) return;
	if (zoom < getMinMapZoom(layer)) return labels.zoomIn;
	if (isFailed) return labels.tilesFailed;

	return getCenterText(layer.center?.year, year);
}

const RasterChoice: FC<{
	isPartial?: boolean;
	isSelected: boolean;
	label: string;
	onChoose: () => void;
	tooltip?: string | undefined;
}> = function RasterChoice({ isPartial = false, isSelected, label, onChoose, tooltip }) {
	return (
		<button
			aria-pressed={isSelected}
			className="map-raster-choice"
			data-partial={isPartial ? '' : undefined}
			onClick={onChoose}
			title={tooltip}
			type="button"
		>
			{label}
		</button>
	);
};

const RasterLayerChoices: FC<{ panel: RasterPanelState }> = function RasterLayerChoices({ panel }) {
	return (
		<div aria-label={labels.layers} className="map-raster-choices" role="group">
			<RasterChoice
				isSelected={!panel.isOn}
				label={labels.off}
				onChoose={() => {
					panel.setIsOn(false);
				}}
			/>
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
		</div>
	);
};

const RasterLayerOptions: FC<{ layer: RasterLayer; panel: RasterPanelState }> =
	function RasterLayerOptions({ layer, panel }) {
		return (
			<>
				{layer.years.length > 0 ? (
					<div aria-label={labels.years} className="map-raster-choices" role="group">
						{layer.years.map(({ isPartial, year }) => (
							<RasterChoice
								isPartial={isPartial}
								isSelected={year === panel.year}
								key={year}
								label={String(year)}
								onChoose={() => {
									panel.setYear(year);
								}}
								tooltip={isPartial ? labels.partial : undefined}
							/>
						))}
					</div>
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
			{panel.layer && panel.isOn ? (
				<RasterLayerOptions layer={panel.layer} panel={panel} />
			) : undefined}
			<p className="map-raster-notice" role="status" title={panel.layer?.center?.note}>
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
		const { isOn, layer, opacity } = panel;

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
				{isOpen ? (
					<RasterPanel id={panelId} openerRef={openerRef} panel={panel} ref={overlayRef} />
				) : undefined}
				{isOn && layer ? <MapSourceRaster layer={layer} opacity={opacity} /> : undefined}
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
