import type { CSSProperties, FC, PropsWithChildren, RefObject } from 'react';
import type { ControlPosition } from 'react-map-gl/maplibre';

import { getNumberFormat } from '@spectralcodex/shared/i18n';
import { memo, useId } from 'react';

import type { MapFilterStatusOption } from '#data/data-filter.ts';

import { ControlButton } from '#controls/controls-button.tsx';
import { CustomControlPortal } from '#controls/controls-custom.tsx';
import { useOverlay } from '#controls/controls-overlay.ts';
import { ControlPanel } from '#controls/controls-panel.tsx';
import { ControlTile } from '#controls/controls-tile.tsx';
import { useMapCanvasData } from '#data/data-canvas.tsx';
import {
	defaultMapFilter,
	hasActiveFilter,
	mapFilterLevels,
	mapFilterStatusOptions,
	toggleShownStatus,
} from '#data/data-filter.ts';
import { useIsMapLoading } from '#data/data-query.ts';
import { getActiveAttribute } from '#lib/active-attribute.ts';
import { getCanvasPalette } from '#lib/canvas-palette.ts';
import { useMapConfig } from '#lib/config.tsx';
import { mapControlClassName } from '#lib/constants.ts';
import { MapIconFilters, MapIconFrame, MapIconRating } from '#lib/icons.tsx';
import { useTrackMap } from '#lib/track-hook.ts';
import { useMapStore, useMapStoreApi } from '#store/store.tsx';

interface StatusSwatchStyle extends CSSProperties {
	'--map-status-edge': string;
	'--map-status-edge-dark': string;
	'--map-status-fill': string;
	'--map-status-fill-dark': string;
}

const lightPalette = getCanvasPalette(false);
const darkPalette = getCanvasPalette(true);

function getStatusSwatchStyle({ status }: MapFilterStatusOption): StatusSwatchStyle {
	return {
		'--map-status-edge': lightPalette.statusStroke[status],
		'--map-status-edge-dark': darkPalette.statusStroke[status],
		'--map-status-fill': lightPalette.statusFill[status],
		'--map-status-fill-dark': darkPalette.statusFill[status],
	};
}

const MapFilterStatusTile: FC<{
	isPressed: boolean;
	option: MapFilterStatusOption;
}> = memo(function MapFilterStatusTile({ isPressed, option }) {
	const store = useMapStoreApi();
	const { setFilter } = useMapStore((state) => state.actions);
	const isShowChinese = useMapConfig().languages.some((language) => language.startsWith('zh'));

	return (
		<ControlTile
			className="map-filter-status"
			isPressed={isPressed}
			label={option.title}
			onPress={() => {
				const { shownStatuses } = store.getState().filter;

				setFilter({ shownStatuses: toggleShownStatus(shownStatuses, option.status) });
			}}
			style={getStatusSwatchStyle(option)}
		>
			{isShowChinese ? (
				<span className="map-filter-status-zh" lang="zh-Hant">
					{option.titleZh}
				</span>
			) : undefined}
		</ControlTile>
	);
});

const MapFilterStatusTiles: FC = function MapFilterStatusTiles() {
	const shownStatuses = useMapStore((state) => state.filter.shownStatuses);
	const { messages } = useMapConfig();

	return (
		<div
			aria-label={messages.statusFilterAriaLabel}
			className="map-filter-statuses"
			role="group"
			{...getActiveAttribute(shownStatuses.length > 0)}
		>
			{mapFilterStatusOptions.map((option) => (
				<MapFilterStatusTile
					isPressed={shownStatuses.includes(option.status)}
					key={option.status}
					option={option}
				/>
			))}
		</div>
	);
};

const MapFilterRow: FC<PropsWithChildren<{ className?: string | undefined; label: string }>> =
	function MapFilterRow({ children, className, label }) {
		const labelId = useId();

		return (
			<div className="map-filter-row">
				<span className="map-control-label" id={labelId}>
					{label}
				</span>
				<div
					aria-labelledby={labelId}
					className={className ? `map-filter-levels ${className}` : 'map-filter-levels'}
					role="group"
				>
					{children}
				</div>
			</div>
		);
	};

const MapFilterMinimumRow: FC<{
	ariaLabel: string;
	className?: string;
	label: string;
	level: number;
	onChoose: (level: number) => void;
}> = function MapFilterMinimumRow({ ariaLabel, className, label, level, onChoose }) {
	const { messages } = useMapConfig();
	const [anyLevel, ...levels] = mapFilterLevels;
	const highestLevel = levels.at(-1);

	return (
		<MapFilterRow className={className} label={label}>
			<ControlTile
				ariaLabel={`${ariaLabel} ${messages.filterAny}`}
				isHeld={level === anyLevel}
				isPressed={level === anyLevel}
				label={messages.filterAny}
				onPress={() => {
					onChoose(anyLevel);
				}}
			/>
			{levels.map((value) => (
				<ControlTile
					ariaLabel={`${ariaLabel} ${String(value)}`}
					isPressed={level === value}
					key={value}
					label={value === highestLevel ? String(value) : `${String(value)}+`}
					onPress={() => {
						onChoose(level === value ? anyLevel : value);
					}}
				>
					<MapIconFrame className="map-filter-star-icon">
						<MapIconRating />
					</MapIconFrame>
				</ControlTile>
			))}
		</MapFilterRow>
	);
};

const MapFilterRatingRow: FC = function MapFilterRatingRow() {
	const rating = useMapStore((state) => state.filter.rating);
	const { messages } = useMapConfig();
	const { setFilter } = useMapStore((state) => state.actions);

	return (
		<MapFilterMinimumRow
			ariaLabel={messages.ratingFilterAriaLabel}
			className={mapControlClassName.filterRating}
			label={messages.ratingFilterLabel}
			level={rating}
			onChoose={(level) => {
				setFilter({ rating: level });
			}}
		/>
	);
};

const MapFilterObjectiveRow: FC = function MapFilterObjectiveRow() {
	const objective = useMapStore((state) => state.filter.objective);
	const { setFilter } = useMapStore((state) => state.actions);

	return (
		<MapFilterMinimumRow
			ariaLabel="Minimum objective"
			label="Objective"
			level={objective}
			onChoose={(level) => {
				setFilter({ objective: level });
			}}
		/>
	);
};

const MapFilterPrecisionRow: FC = function MapFilterPrecisionRow() {
	const precision = useMapStore((state) => state.filter.precision);
	const { messages } = useMapConfig();
	const { setFilter } = useMapStore((state) => state.actions);

	function getLabel(level: number) {
		if (level === defaultMapFilter.precision) return messages.filterAny;

		return level === 1 ? '1' : `≤${String(level)}`;
	}

	return (
		<MapFilterRow label="Precision">
			{mapFilterLevels.map((level) => (
				<ControlTile
					isHeld={precision === level && level === defaultMapFilter.precision}
					isPressed={precision === level}
					key={level}
					label={getLabel(level)}
					onPress={() => {
						setFilter({ precision: level });
					}}
				/>
			))}
		</MapFilterRow>
	);
};

const MapFilterHeader: FC = function MapFilterHeader() {
	const { filteredCount, totalCount } = useMapCanvasData();
	const isActive = useMapStore((state) => hasActiveFilter(state.filter));
	const { messages } = useMapConfig();
	const { setFilter } = useMapStore((state) => state.actions);
	const numberFormat = getNumberFormat('en', undefined);

	return (
		<>
			<span className="map-filter-count">
				<b>{numberFormat.format(filteredCount)}</b> {messages.filterCountOf}{' '}
				{numberFormat.format(totalCount)}
			</span>
			<button
				aria-disabled={!isActive}
				className="map-filter-reset"
				onClick={() => {
					setFilter(defaultMapFilter);
				}}
				type="button"
			>
				{messages.filterReset}
			</button>
		</>
	);
};

const MapFilterPanel: FC<{
	id: string;
	openerRef: RefObject<HTMLButtonElement | null>;
	ref: RefObject<HTMLDivElement | null>;
}> = function MapFilterPanel({ id, openerRef, ref }) {
	const { isObjectiveFilterEnabled, messages } = useMapConfig();

	return (
		<ControlPanel
			header={<MapFilterHeader />}
			id={id}
			openerRef={openerRef}
			ref={ref}
			title={messages.filterTitle}
		>
			<MapFilterStatusTiles />
			<MapFilterRatingRow />
			{isObjectiveFilterEnabled ? <MapFilterObjectiveRow /> : undefined}
			{import.meta.env.DEV ? <MapFilterPrecisionRow /> : undefined}
		</ControlPanel>
	);
};

export const FilterControl: FC<{ position: ControlPosition }> = function FilterControl({
	position,
}) {
	const isFilterActive = useMapStore((state) => hasActiveFilter(state.filter));
	const isLoading = useIsMapLoading();
	const { messages } = useMapConfig();
	const trackMap = useTrackMap();
	const panelId = useId();
	const { close, isOpen, open, openerRef, overlayRef } = useOverlay('filter');

	return (
		<>
			<CustomControlPortal position={position}>
				<ControlButton
					aria-controls={panelId}
					aria-expanded={isOpen}
					className={mapControlClassName.filter}
					disabled={isLoading}
					icon={<MapIconFilters />}
					isIndicatorActive={isFilterActive}
					label={isFilterActive ? messages.filterMenuActiveAriaLabel : messages.filterMenuAriaLabel}
					onClick={(event) => {
						if (isLoading) return;

						if (isOpen) {
							close(event.detail === 0 ? 'keyboard' : 'pointer');
							return;
						}

						trackMap({ name: 'map-filter-open' });
						open();
					}}
					ref={openerRef}
				/>
			</CustomControlPortal>
			{isOpen ? <MapFilterPanel id={panelId} openerRef={openerRef} ref={overlayRef} /> : undefined}
		</>
	);
};
