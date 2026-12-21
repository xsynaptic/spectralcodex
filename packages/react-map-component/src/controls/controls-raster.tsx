import type { FC } from 'react';
import type { MapRef } from 'react-map-gl/maplibre';

import { useEffect, useState } from 'react';
import { useMap } from 'react-map-gl/maplibre';

import type { RasterLayer, RasterPhoto } from '#data/data-raster.ts';

import { LayerChoice, LayerOpacity } from '#controls/controls-layer-options.tsx';
import { readSavedRasterLayer, writeSavedRasterLayer } from '#controls/controls-saved-layers.ts';
import { useRasterCenter, useRasterLayers } from '#data/data-raster.ts';
import { useMapConfig } from '#lib/config.tsx';
import { MapIconClose } from '#lib/icons.tsx';
import { usePageHide } from '#lib/page-hide.ts';
import { getMinMapZoom } from '#source/source-raster.tsx';

const labels = {
	blank: 'Nothing at the center of the view.',
	empty: 'Nothing available here.',
	layers: 'Old maps and aerial photos',
	looking: 'Checking the center of the view…',
	lookupFailed: 'Could not look up this place.',
	nearest: 'Nearest to',
	off: 'Off',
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

function useRasterChoices() {
	const { mapId } = useMapConfig();
	const [saved] = useState(() => readSavedRasterLayer(mapId));
	const [isOn, setIsOn] = useState(saved.isOn);
	const [layerId, setLayerId] = useState(saved.layerId);
	const [opacity, setOpacity] = useState(saved.opacity);
	const [topId, setTopId] = useState(saved.topId);
	const [year, setYear] = useState(saved.year);

	usePageHide(() => {
		writeSavedRasterLayer(mapId, { isOn, layerId, opacity, topId, year });
	});

	return {
		isOn,
		layerId,
		opacity,
		setIsOn,
		setLayerId,
		setOpacity,
		setTopId,
		setYear,
		topId,
		year,
	};
}

export function useRasterPanel(url: string, isOpen: boolean) {
	const { layerId, ...choices } = useRasterChoices();
	const { isOn, setYear, year } = choices;
	const { bounds, position, zoom } = useSettledView();
	const lookup = useRasterLayers(url, { bounds, isEnabled: isOpen || isOn, year });
	const layers = lookup.data ?? [];
	const layer = pickLayer(layers, layerId);
	const oldestYear = layer?.years[0]?.year;
	const isTooFarOut = layer !== undefined && zoom < getMinMapZoom(layer);

	if (year === undefined && oldestYear !== undefined) setYear(oldestYear);

	return {
		...choices,
		isTooFarOut,
		layer,
		layers,
		lookup,
		position,
	};
}

export type RasterPanelState = ReturnType<typeof useRasterPanel>;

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

const RasterLayerChoices: FC<{ panel: RasterPanelState }> = function RasterLayerChoices({ panel }) {
	return (
		<div aria-label={labels.layers} className="map-layer-choices" role="group">
			{panel.layers.map(({ id, label, tooltip }) => (
				<LayerChoice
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
			<LayerChoice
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
			<div aria-label={labels.photos} className="map-layer-choices" role="group">
				{photos.map(({ id, note }) => (
					<LayerChoice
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
				<div aria-label={labels.years} className="map-layer-choices" role="group">
					{layer.years.map(({ isPartial, label, year }) => (
						<LayerChoice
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
				<p className="map-layer-notice" role="status">
					{getCenterNotice(center, { year: panel.year, years: layer.years })}
				</p>
				{center.data && center.data.length > 1 ? (
					<RasterPhotoChoices panel={panel} photos={center.data} />
				) : undefined}
				<LayerOpacity onChange={panel.setOpacity} opacity={panel.opacity} />
			</>
		);
	};

export const RasterSection: FC<{ panel: RasterPanelState }> = function RasterSection({ panel }) {
	return (
		<>
			{panel.layer ? <RasterLayerChoices panel={panel} /> : undefined}
			{panel.layer && panel.isOn && !panel.isTooFarOut ? (
				<RasterLayerOptions layer={panel.layer} panel={panel} />
			) : undefined}
			<p className="map-layer-notice" role="status">
				{getNotice(panel)}
			</p>
		</>
	);
};
