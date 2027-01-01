import { GeneralGcpTransformer } from '@allmaps/transform';
import { booleanPointInPolygon } from '@turf/boolean-point-in-polygon';
import { polygon } from '@turf/helpers';

type Position = [x: number, y: number];

interface ControlPoint {
	destination: Position;
	source: Position;
}

const samplesPerSide = 50;
const sampleMargin = 0.25;
const shareSteps = 50;

function getSamples(outline: Array<Position>, evenFit: GeneralGcpTransformer) {
	const corners = outline.map((corner) => evenFit.transformBackward(corner));
	const columns = corners.map(([x]) => x);
	const rows = corners.map(([, y]) => y);
	const left = Math.min(...columns);
	const top = Math.min(...rows);
	const size = Math.max(Math.max(...columns) - left, Math.max(...rows) - top);
	const step = (size * (1 + sampleMargin * 2)) / samplesPerSide;
	const samples: Array<Position> = [];

	for (let column = 0; column <= samplesPerSide; column++) {
		for (let row = 0; row <= samplesPerSide; row++) {
			samples.push([
				left - size * sampleMargin + column * step,
				top - size * sampleMargin + row * step,
			]);
		}
	}

	return { samples, step: step / 100 };
}

function getScales(fit: GeneralGcpTransformer, [x, y]: Position, step: number) {
	const from = fit.transformForward([x, y]);
	const right = fit.transformForward([x + step, y]);
	const below = fit.transformForward([x, y + step]);
	const a = (right[0] - from[0]) / step;
	const b = (below[0] - from[0]) / step;
	const c = (right[1] - from[1]) / step;
	const d = (below[1] - from[1]) / step;
	const turned = Math.hypot(a + d, b - c);
	const mirrored = Math.hypot(a - d, b + c);

	return { largest: (turned + mirrored) / 2, smallest: Math.max(0, turned - mirrored) / 2 };
}

export function fitScan(
	outline: Array<Position>,
	controlPoints: Array<ControlPoint>,
	maxStretch: number,
) {
	const evenFit = new GeneralGcpTransformer(controlPoints, 'helmert');
	const { samples, step } = getSamples(outline, evenFit);
	const shape = polygon([[...outline, ...outline.slice(0, 1)]]);

	function getStretch(fit: GeneralGcpTransformer) {
		let stretch = 1;

		for (const sample of samples) {
			if (!booleanPointInPolygon(fit.transformForward(sample), shape)) continue;

			const even = getScales(evenFit, sample, step).largest;
			const { largest, smallest } = getScales(fit, sample, step);

			stretch = Math.max(stretch, largest / even, even / smallest);
		}

		return stretch;
	}

	for (let share = shareSteps; share > 0; share--) {
		const easedPoints = controlPoints.map(({ destination, source }) => {
			const [x, y] = evenFit.transformForward(source);
			const eased: Position = [
				x + ((destination[0] - x) * share) / shareSteps,
				y + ((destination[1] - y) * share) / shareSteps,
			];

			return { destination: eased, source };
		});
		const fit = new GeneralGcpTransformer(easedPoints, 'thinPlateSpline');

		if (getStretch(fit) <= maxStretch) return fit;
	}

	return evenFit;
}
