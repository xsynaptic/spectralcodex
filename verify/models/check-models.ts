import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { text } from 'node:stream/consumers';

import type { ModelClaims } from './claims.ts';

import { claims } from './claims.ts';

interface CheckResult {
	isPassed: boolean;
	line: string;
	output?: string;
}

interface ExpressionRow {
	count: number;
	end: number;
	label: string;
	module: string;
	start: number;
}

interface TlcRun {
	cfg: Array<string>;
	flags?: Array<string>;
	label: string;
	model: string;
	module: string;
}

const modelsDirectory = import.meta.dirname;
const composeArguments = ['compose', '-f', path.join(modelsDirectory, 'compose.yaml')];

// Each container's JVM may take a quarter of Docker's memory, so a fifth at once could run it out
const concurrentRuns = 4;

const tlcExitCode = {
	deadlock: 11,
	holds: 0,
	invariantBroken: 12,
	propertyBroken: 13,
} as const;

const coverageRowPattern = /^<(\w+) line [^>]*>: \d+:(\d+)$/gm;
const expressionRowPattern =
	/^\s+\|*line (\d+), col (\d+) to line (\d+), col (\d+) of module (\w+): (\d+)$/gm;
// A property's coverage block reads 0 even when nothing is wrong, because TLC skips the `vars` in `[][A]_vars` whenever `A` holds
// Only a property's header ends without counts, so this leaves the actions' blocks alone
const propertyCoveragePattern = /^<Action line [^>]*>\n(?: +\|*line .*\n)*/gm;
const coverageHeader = 'The coverage statistics at';
// TLC pretty-prints a long value across lines, with a space inside the brackets
const contractSizePattern = /<<\s*"contract",\s*(\d+)\s*>>/;
const reachedPattern = /<<\s*"reached",/g;
// Progress lines repeat this phrase with thousands separators; only the final summary starts a line
const finalCountPattern = /^\d+ states generated, (\d+) distinct states found/m;

async function runTlc(runDirectory: string, { cfg, flags = [], label, model, module }: TlcRun) {
	const configFile = `${model}-${label}.cfg`;

	writeFileSync(path.join(runDirectory, configFile), `${cfg.join('\n')}\n`);

	const tlc = spawn(
		'docker',
		[
			...composeArguments,
			'run',
			'--rm',
			'-q',
			'-v',
			`${runDirectory}:/cfg:ro`,
			'tlc',
			'-workers',
			'1',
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

	if (status === tlcExitCode.holds) return { output, status, verdict: 'holds' } as const;
	if (status === tlcExitCode.invariantBroken || status === tlcExitCode.propertyBroken) {
		return { output, status, verdict: 'breaks' } as const;
	}

	return { output, status, verdict: 'error' } as const;
}

function getToolError(
	model: string,
	label: string,
	{ output, status }: { output: string; status: null | number },
): CheckResult {
	const cause = status === tlcExitCode.deadlock ? 'a deadlock' : `exit ${String(status)}`;

	return {
		isPassed: false,
		line: `${model}: TLC stopped the ${label} run with ${cause}`,
		output,
	};
}

function getRuleKeyword({ properties }: ModelClaims, rule: string) {
	return properties.includes(rule) ? 'PROPERTY' : 'INVARIANT';
}

function getRuleLines(keyword: string, rules: Array<string>) {
	return rules.length > 0 ? [`${keyword} ${rules.join(' ')}`] : [];
}

// TLC prints a block every `-coverage` interval, so an action reached late reads 0 in the earlier ones
function readCoverage(output: string) {
	const finalCoverage = output
		.slice(output.lastIndexOf(coverageHeader))
		.replaceAll(propertyCoveragePattern, '');
	const deadActions: Array<string> = [];
	let isInitCovered = false;

	for (const [, action, total] of finalCoverage.matchAll(coverageRowPattern)) {
		if (action === 'Init') isInitCovered = true;
		if (action === undefined || action === 'Init' || total !== '0') continue;
		deadActions.push(action);
	}

	const deadExpressions = readDeadExpressions(finalCoverage);

	return { deadActions, deadExpressions, isInitCovered };
}

function toPosition(line: string | undefined, column: string | undefined): number {
	return Number(line) * 10_000 + Number(column);
}

// TLC counts per call site, so a branch one caller can never take reads 0 there while another caller takes it
// Rows split finer at some call sites than at others, so a zero row inside any evaluated row is live
function readDeadExpressions(finalCoverage: string): Array<string> {
	// Array.from rather than iterator helpers, which a tsconfig lib before esnext lacks
	const rows: Array<ExpressionRow> = Array.from(
		finalCoverage.matchAll(expressionRowPattern),
		([, startLine, startColumn, endLine, endColumn, module = '', count]) => ({
			count: Number(count),
			end: toPosition(endLine, endColumn),
			label: `${module}.tla:${String(startLine)}:${String(startColumn)}`,
			module,
			start: toPosition(startLine, startColumn),
		}),
	);
	const liveRows = rows.filter((row) => row.count > 0);
	const dead = new Set<string>();

	for (const row of rows) {
		if (row.count > 0) continue;

		const isCovered = liveRows.some(
			(live) => live.module === row.module && live.start <= row.start && row.end <= live.end,
		);

		if (!isCovered) dead.add(row.label);
	}

	return [...dead];
}

function getCoverageFailure(model: string, output: string): CheckResult | undefined {
	const { deadActions, deadExpressions, isInitCovered } = readCoverage(output);

	// Unparsed coverage would otherwise read as every action enabled
	if (!isInitCovered) {
		return {
			isPassed: false,
			line: `${model}: no coverage rows read from TLC's output`,
			output,
		};
	}

	if (deadActions.length > 0) {
		return {
			isPassed: false,
			line: `${model}: never enabled: ${deadActions.join(', ')}`,
		};
	}

	if (deadExpressions.length > 0) {
		return {
			isPassed: false,
			line: `${model}: never evaluated: ${deadExpressions.join(', ')}`,
		};
	}

	return;
}

function getContractFailure(
	model: string,
	contract: string | undefined,
	output: string,
): CheckResult | undefined {
	if (contract === undefined) return;

	const size = contractSizePattern.exec(output)?.[1];
	const reached = output.match(reachedPattern)?.length ?? 0;

	if (size === undefined) {
		return {
			isPassed: false,
			line: `${model}: ${contract} printed no contract size`,
			output,
		};
	}

	if (reached !== Number(size)) {
		return {
			isPassed: false,
			line: `${model}: ${String(reached)} of the contract's ${size} members reached`,
		};
	}

	return;
}

function getHoldsLine(model: string, { contract, holds, properties }: ModelClaims, output: string) {
	const rules = [...holds, ...properties];
	const states = finalCountPattern.exec(output)?.[1] ?? '?';
	const holding = rules.length > 0 ? `${rules.join(', ')} hold` : 'no rule holds yet';
	const exact = contract === undefined ? '' : ', every member of the contract reached';

	return `${model}: ${holding} over ${states} states, every action enabled${exact}`;
}

async function checkHolds(
	runDirectory: string,
	model: string,
	modelClaims: ModelClaims,
): Promise<CheckResult> {
	const { contract, holds, properties } = modelClaims;
	const invariants = contract === undefined ? holds : [...holds, contract];
	const run = await runTlc(runDirectory, {
		cfg: [
			'SPECIFICATION Spec',
			...getRuleLines('INVARIANT', invariants),
			...getRuleLines('PROPERTY', properties),
		],
		flags: ['-coverage', '1'],
		label: 'holds',
		model,
		module: 'spec',
	});

	if (run.verdict === 'error') return getToolError(model, 'holds', run);
	if (run.verdict === 'breaks') {
		return {
			isPassed: false,
			line: `${model}: a rule that should hold breaks`,
			output: run.output,
		};
	}

	const failure =
		getCoverageFailure(model, run.output) ?? getContractFailure(model, contract, run.output);

	if (failure) return failure;

	return {
		isPassed: true,
		line: getHoldsLine(model, modelClaims, run.output),
	};
}

async function checkMutant(
	runDirectory: string,
	model: string,
	{ keyword, mutant, replace, rule }: ModelClaims['mutants'][number] & { keyword: string },
): Promise<CheckResult> {
	const run = await runTlc(runDirectory, {
		cfg: [
			'SPECIFICATION Spec',
			`${keyword} ${rule}`,
			`CONSTANT ${replace} <- ${mutant}`,
			// The holds run owns deadlock; a mutant is judged only on its rule
			'CHECK_DEADLOCK FALSE',
		],
		label: `mutant-${mutant}-${rule}`,
		model,
		module: 'mutants',
	});

	if (run.verdict === 'error') return getToolError(model, `mutant ${mutant}`, run);
	if (run.verdict === 'holds') {
		return {
			isPassed: false,
			line: `${model}: mutant ${mutant} leaves ${rule} holding`,
		};
	}

	return { isPassed: true, line: `${model}: mutant ${mutant} breaks ${rule}` };
}

async function checkFinding(
	runDirectory: string,
	model: string,
	{ isTemporal = false, rule }: ModelClaims['findings'][number],
): Promise<CheckResult> {
	const run = await runTlc(runDirectory, {
		cfg: [
			'SPECIFICATION Spec',
			`${isTemporal ? 'PROPERTY' : 'INVARIANT'} ${rule}`,
			'CHECK_DEADLOCK FALSE',
		],
		label: `finding-${rule}`,
		model,
		module: 'spec',
	});

	if (run.verdict === 'error') return getToolError(model, `finding ${rule}`, run);
	if (run.verdict === 'holds') {
		return {
			isPassed: false,
			line: `${model}: finding ${rule} now holds; move it to holds`,
		};
	}

	return { isPassed: true, line: `${model}: finding ${rule} still breaks` };
}

async function checkWitness(runDirectory: string, model: string): Promise<CheckResult> {
	const run = await runTlc(runDirectory, {
		cfg: ['SPECIFICATION WitnessSpec', 'INVARIANT PathNotReplayed', 'CHECK_DEADLOCK FALSE'],
		label: 'witness',
		model,
		module: 'witness',
	});

	if (run.verdict === 'error') return getToolError(model, 'witness', run);
	if (run.verdict === 'holds') {
		return {
			isPassed: false,
			line: `${model}: the witness path is not reachable`,
		};
	}

	return { isPassed: true, line: `${model}: the witness path is reachable` };
}

function* checkModel(runDirectory: string, model: string, modelClaims: ModelClaims | undefined) {
	if (!modelClaims) {
		yield { isPassed: false, line: `${model}: no entry in claims` };
		return;
	}

	if (!existsSync(path.join(modelsDirectory, model, 'spec.tla'))) {
		yield {
			isPassed: false,
			line: `${model}: claims names a model with no spec.tla`,
		};
		return;
	}

	// TypeOK only bounds the variables, so a mutant of it would test TLC rather than the model
	// A state predicate listed as a property is checked on Init alone, and only a mutant shows that
	const unmutatedRules = [...modelClaims.holds, ...modelClaims.properties].filter(
		(rule) => rule !== 'TypeOK' && modelClaims.mutants.every((mutant) => mutant.rule !== rule),
	);

	if (unmutatedRules.length > 0) {
		yield {
			isPassed: false,
			line: `${model}: no mutant shows these can break: ${unmutatedRules.join(', ')}`,
		};
	}

	yield checkHolds(runDirectory, model, modelClaims);

	for (const mutant of modelClaims.mutants) {
		if (![...modelClaims.holds, ...modelClaims.properties].includes(mutant.rule)) {
			yield {
				isPassed: false,
				line: `${model}: mutant ${mutant.mutant} targets ${mutant.rule}, not a holding rule`,
			};
			continue;
		}

		yield checkMutant(runDirectory, model, {
			...mutant,
			keyword: getRuleKeyword(modelClaims, mutant.rule),
		});
	}

	for (const finding of modelClaims.findings) {
		yield checkFinding(runDirectory, model, finding);
	}

	if (existsSync(path.join(modelsDirectory, model, 'witness.tla'))) {
		yield checkWitness(runDirectory, model);
	}
}

function* checkModels(runDirectory: string) {
	for (const model of models) {
		yield* checkModel(runDirectory, model, claimsByModel.get(model));
	}
}

// A check starts when a worker takes it from the generator, so the number of workers caps how many run at once
async function runChecks(checks: ReturnType<typeof checkModels>) {
	const started: Array<Promise<CheckResult>> = [];

	async function work() {
		for (const check of checks) {
			const result = Promise.resolve(check);

			started.push(result);
			await result;
		}
	}

	await Promise.all(Array.from({ length: concurrentRuns }, work));

	return Promise.all(started);
}

function reportResult({ isPassed, line, output }: CheckResult) {
	console.log(`${isPassed ? 'ok  ' : 'FAIL'} ${line}`);

	if (!isPassed && output) console.log(output.split('\n').slice(-30).join('\n'));
}

const claimsByModel = new Map<string, ModelClaims>(Object.entries(claims));
const modelDirectories = readdirSync(modelsDirectory, { withFileTypes: true })
	.filter((entry) => entry.isDirectory())
	.map((entry) => entry.name);
const models = [...new Set([...modelDirectories, ...claimsByModel.keys()])];

// Compose reuses any image carrying the tag, so a changed Dockerfile only lands through a build
const build = spawnSync('docker', [...composeArguments, 'build', '-q'], {
	stdio: 'inherit',
});

if (build.status !== 0) throw new Error('The TLC image failed to build');

const runDirectory = mkdtempSync(path.join(tmpdir(), 'check-models-'));

try {
	const results = await runChecks(checkModels(runDirectory));

	for (const result of results) reportResult(result);

	process.exitCode = results.every((result) => result.isPassed) ? 0 : 1;
} finally {
	rmSync(runDirectory, { force: true, recursive: true });
}
