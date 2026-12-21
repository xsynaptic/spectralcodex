import type { CSSProperties, FC, PropsWithChildren, RefObject } from 'react';
import type { ControlPosition } from 'react-map-gl/maplibre';

import { memo, useId } from 'react';

import type { MapFilterStatusOption } from '#data/data-filter.ts';

import { ControlButton } from '#controls/controls-button.tsx';
import { CustomControlPortal } from '#controls/controls-custom.tsx';
import { useOverlay } from '#controls/controls-overlay.ts';
import { ControlPanel } from '#controls/controls-panel.tsx';
import { hasActiveFilter, mapFilterStatusOptions } from '#data/data-filter.ts';
import { useIsMapLoading } from '#data/data-query.ts';
import { getActiveAttribute } from '#lib/active-attribute.ts';
import { getCanvasPalette } from '#lib/canvas-palette.ts';
import { useMapConfig } from '#lib/config.tsx';
import { mapControlClassName } from '#lib/constants.ts';
import { MapIconFilters, MapIconRating } from '#lib/icons.tsx';
import { useTrackMap } from '#lib/track-hook.ts';
import { useMapStore, useMapStoreApi } from '#store/store.tsx';

// Bilingual secondary labels; kept local pending the deferred map-portability work
const chineseShowHideLabels = {
	hideAll: '隱藏全部',
	showAll: '顯示全部',
} as const;

const filterLevels = [1, 2, 3, 4, 5] as const;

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

const MapFilterLabel: FC<{ title: string; titleZh: string }> = function MapFilterLabel({
	title,
	titleZh,
}) {
	const isShowChinese = useMapConfig().languages.some((language) => language.startsWith('zh'));

	return (
		<span className="map-filter-label">
			<span>{title}</span>
			{isShowChinese ? <span className="map-filter-label-zh">{titleZh}</span> : undefined}
		</span>
	);
};

const MapFilterMenuItem: FC<PropsWithChildren<{ isActive?: boolean }>> =
	function MapFilterMenuItem({ children, isActive = false }) {
		return (
			<li className="map-filter-menu-item" {...getActiveAttribute(isActive)}>
				{children}
			</li>
		);
	};

const MapFilterStatusMenuItem: FC<{
	isFiltered: boolean;
	option: MapFilterStatusOption;
}> = memo(function MapFilterStatusMenuItem({ isFiltered, option }) {
	const store = useMapStoreApi();
	const { setFilter } = useMapStore((state) => state.actions);

	return (
		<MapFilterMenuItem isActive={isFiltered}>
			<button
				aria-pressed={!isFiltered}
				className="map-filter-button"
				onClick={() => {
					const hidden = store.getState().filter.status;

					setFilter({
						status: isFiltered
							? hidden.filter((hiddenStatus) => hiddenStatus !== option.status)
							: [...hidden, option.status],
					});
				}}
				type="button"
			>
				<span className="map-filter-swatch" style={getStatusSwatchStyle(option)}></span>
				<MapFilterLabel title={option.title} titleZh={option.titleZh} />
			</button>
		</MapFilterMenuItem>
	);
});

const MapFilterStatusShowHideMenu: FC = function MapFilterStatusShowHideMenu() {
	const { messages } = useMapConfig();
	const { setFilter } = useMapStore((state) => state.actions);

	return (
		<>
			<MapFilterMenuItem>
				<button
					className="map-filter-button"
					onClick={() => {
						setFilter({ status: [] });
					}}
					type="button"
				>
					<span className="map-filter-swatch-showhide"></span>
					<MapFilterLabel title={messages.showAll} titleZh={chineseShowHideLabels.showAll} />
				</button>
			</MapFilterMenuItem>
			<MapFilterMenuItem>
				<button
					className="map-filter-button"
					onClick={() => {
						setFilter({ status: mapFilterStatusOptions.map((option) => option.status) });
					}}
					type="button"
				>
					<span className="map-filter-swatch-showhide"></span>
					<MapFilterLabel title={messages.hideAll} titleZh={chineseShowHideLabels.hideAll} />
				</button>
			</MapFilterMenuItem>
		</>
	);
};

const MapFilterRatingMenuItem: FC = function MapFilterRatingMenuItem() {
	const rating = useMapStore((state) => state.filter.rating);
	const { messages } = useMapConfig();
	const { setFilter } = useMapStore((state) => state.actions);

	return (
		<li>
			<span className={mapControlClassName.filterRating}>
				{filterLevels.map((value) => (
					<button
						aria-label={`${messages.ratingFilterAriaLabel} ${String(value)}`}
						aria-pressed={rating === value}
						className="map-filter-star"
						key={value}
						onClick={() => {
							setFilter({ rating: rating === value ? 1 : value });
						}}
						type="button"
						{...getActiveAttribute(rating >= value)}
					>
						<svg
							aria-hidden="true"
							className="map-filter-star-icon"
							viewBox="0 0 36 36"
							xmlns="http://www.w3.org/2000/svg"
						>
							<MapIconRating />
						</svg>
					</button>
				))}
			</span>
		</li>
	);
};

const MapFilterLevelMenuItem: FC<{
	label: string;
	level: number;
	onChoose: (level: number) => void;
}> = function MapFilterLevelMenuItem({ label, level, onChoose }) {
	return (
		<li>
			<div aria-label={label} className="map-filter-level-row" role="group">
				<span className="map-filter-level-label">{label}</span>
				{filterLevels.map((value) => (
					<button
						aria-pressed={level === value}
						className="map-filter-level-button"
						key={value}
						onClick={() => {
							onChoose(value);
						}}
						type="button"
					>
						{value}
					</button>
				))}
			</div>
		</li>
	);
};

const MapFilterObjectiveMenuItem: FC = function MapFilterObjectiveMenuItem() {
	const objective = useMapStore((state) => state.filter.objective);
	const { setFilter } = useMapStore((state) => state.actions);

	return (
		<MapFilterLevelMenuItem
			label="Objective"
			level={objective}
			onChoose={(level) => {
				setFilter({ objective: level });
			}}
		/>
	);
};

const MapFilterPrecisionMenuItem: FC = function MapFilterPrecisionMenuItem() {
	const precision = useMapStore((state) => state.filter.precision);
	const { setFilter } = useMapStore((state) => state.actions);

	return (
		<MapFilterLevelMenuItem
			label="Precision"
			level={precision}
			onChoose={(level) => {
				setFilter({ precision: level });
			}}
		/>
	);
};

const MapControlsFilterMenu: FC<{
	id: string;
	openerRef: RefObject<HTMLButtonElement | null>;
	ref: RefObject<HTMLDivElement | null>;
}> = function MapControlsFilterMenu({ id, openerRef, ref }) {
	const hiddenStatuses = useMapStore((state) => state.filter.status);
	const isObjectiveFilterEnabled = useMapConfig().isObjectiveFilterEnabled;

	return (
		<ControlPanel className="map-filter-menu" id={id} openerRef={openerRef} ref={ref}>
			<ul className="map-filter-menu-list">
				{mapFilterStatusOptions.map((option) => (
					<MapFilterStatusMenuItem
						isFiltered={hiddenStatuses.includes(option.status)}
						key={option.status}
						option={option}
					/>
				))}
				<MapFilterStatusShowHideMenu />
				<MapFilterRatingMenuItem />
				{isObjectiveFilterEnabled ? <MapFilterObjectiveMenuItem /> : undefined}
				{import.meta.env.DEV ? <MapFilterPrecisionMenuItem /> : undefined}
			</ul>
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
			{isOpen ? (
				<MapControlsFilterMenu id={panelId} openerRef={openerRef} ref={overlayRef} />
			) : undefined}
		</>
	);
};
