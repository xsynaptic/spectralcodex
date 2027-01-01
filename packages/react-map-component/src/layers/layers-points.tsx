import type { FC } from 'react';

import { useEffect } from 'react';
import { useMap } from 'react-map-gl/maplibre';

import { ControlSwitch } from '#controls/controls-inputs.tsx';
import { defaultPointsChoices, savedPoints, useSavedChoices } from '#layers/layers-saved.ts';
import { MapLayerIdEnum } from '#source/source-config.ts';

const label = 'Points';

const pointLayerIds = [
	MapLayerIdEnum.Clusters,
	MapLayerIdEnum.ClustersLabel,
	MapLayerIdEnum.ConnectionsBand,
	MapLayerIdEnum.ConnectionsLine,
	MapLayerIdEnum.Points,
	MapLayerIdEnum.PointsImage,
	MapLayerIdEnum.PointsTarget,
	MapLayerIdEnum.TargetsLabel,
];

export function usePointsPanel() {
	const { choices, updateChoices } = useSavedChoices(savedPoints, defaultPointsChoices);
	const { current: map } = useMap();
	const { isOn } = choices;

	useEffect(() => {
		if (!map) return;

		const instance = map.getMap();
		const visibility = isOn ? 'visible' : 'none';

		function applyVisibility() {
			for (const id of pointLayerIds) {
				if (!instance.getLayer(id)) continue;
				if ((instance.getLayoutProperty(id, 'visibility') ?? 'visible') === visibility) continue;

				instance.setLayoutProperty(id, 'visibility', visibility);
			}
		}

		applyVisibility();
		instance.getContainer().toggleAttribute('data-map-points-hidden', !isOn);
		instance.on('styledata', applyVisibility);

		return () => {
			instance.off('styledata', applyVisibility);
		};
	}, [isOn, map]);

	return { isOn, updateChoices };
}

export const PointsSection: FC<{ panel: ReturnType<typeof usePointsPanel> }> =
	function PointsSection({ panel: { isOn, updateChoices } }) {
		return (
			<div className="map-layers-section">
				<div className="map-layers-heading">
					<span className="map-control-label">{label}</span>
					<ControlSwitch
						isOn={isOn}
						label={label}
						onToggle={() => {
							updateChoices({ isOn: !isOn });
						}}
					/>
				</div>
			</div>
		);
	};
