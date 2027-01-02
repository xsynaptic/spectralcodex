import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { text } from 'node:stream/consumers';

interface TlcRun {
	cfg: Array<string>;
	flags?: Array<string>;
	label: string;
	model: string;
	module: string;
	rule?: string;
	workers?: number;
}

export const modelsDirectory = import.meta.dirname;
export const composeArguments = ['compose', '-f', path.join(modelsDirectory, 'compose.yaml')];

// Change these three together: they are sized for a Docker with 8 CPUs and 4.8 GiB of memory, and Java uses about 300 MiB on top of each heap
export const concurrentRuns = 4;
export const workersPerRun = 2;
const heapPerRun = '800m';

// By default TLC checks temporal properties once a minute, so a mutant that breaks one early would sit waiting for the next check
const breakingRunFlag = '-Dtlc2.TLC.progressInterval=2';

export const tlcExitCode = {
	deadlock: 11,
	holds: 0,
	invariantBroken: 12,
	propertyBroken: 13,
} as const;

const violatedRulePattern =
	/^Error: (?:Invariant|(?:Action p|Temporal p|P)roperty) (\w+) (?:is|was) violated/m;
// TLC also exits with 13 when it fails to evaluate a property, so a rule only counts as broken when the output names it
function getVerdict(output: string, status: null | number, rule: string | undefined) {
	if (status === tlcExitCode.holds) return 'holds';
	if (status !== tlcExitCode.invariantBroken && status !== tlcExitCode.propertyBroken) {
		return 'error';
	}

	const violatedRule = violatedRulePattern.exec(output)?.[1];

	if (violatedRule === undefined) return 'error';
	if (rule !== undefined && violatedRule !== rule) return 'error';

	return 'breaks';
}

export async function runTlc(
	runDirectory: string,
	{ cfg, flags = [], label, model, module, rule, workers = workersPerRun }: TlcRun,
) {
	const configFile = `${model}-${label}.cfg`;
	const javaOptions = [`-Xmx${heapPerRun}`, ...(rule === undefined ? [] : [breakingRunFlag])];

	writeFileSync(path.join(runDirectory, configFile), `${cfg.join('\n')}\n`);

	const tlc = spawn(
		'docker',
		[
			...composeArguments,
			'run',
			'--rm',
			'-q',
			'-e',
			`JAVA_TOOL_OPTIONS=${javaOptions.join(' ')}`,
			'-v',
			`${runDirectory}:/cfg:ro`,
			'tlc',
			'-workers',
			String(workers),
			'-fp',
			'0',
			// The models mount is read-only, so the files TLC writes stay in the container
			'-metadir',
			'/tmp/tlc',
			...flags,
			'-config',
			`/cfg/${configFile}`,
			`${model}/${module}.tla`,
		],
		{ stdio: ['ignore', 'pipe', 'pipe'] },
	);

	const [stdout, stderr, status] = await Promise.all([
		text(tlc.stdout),
		text(tlc.stderr),
		new Promise<null | number>((resolve, reject) => {
			tlc.once('error', reject);
			tlc.once('close', resolve);
		}),
	]);
	const output = `${stdout}${stderr}`;

	return { output, status, verdict: getVerdict(output, status, rule) };
}
