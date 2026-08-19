import crypto from "node:crypto";
import path from "node:path";
import {pathToFileURL} from "node:url";
import {
  SecretKey as BlstSecretKey,
  aggregateSignatures as aggregateBlstSignatures,
} from "@chainsafe/blst";

const lodestarZPath = path.resolve(process.argv[2] ?? "../lodestar-z");
const lodestarModule = await import(pathToFileURL(path.join(lodestarZPath, "bindings/src/blst.js")).href);
const bindingsModule = await import(pathToFileURL(path.join(lodestarZPath, "bindings/src/bindings.js")).href);
const {
  SecretKey: LodestarSecretKey,
  aggregateSignatures: aggregateCheckedSignatures,
} = lodestarModule;
const aggregateUncheckedSignatures = bindingsModule.default.blst.benchmarkAggregateSignaturesUnchecked;
if (typeof aggregateUncheckedSignatures !== "function") {
  throw Error("Build ../lodestar-z after adding benchmarkAggregateSignaturesUnchecked");
}

const COUNTS = [1, 8, 32, 128, 256];
const MAX_SIGNATURE_COUNT = 256;
const SAMPLE_COUNT = 9;
const TARGET_AGGREGATED_SIGNATURES = 80_000;
const MIN_ITERATIONS = 100;
const WARMUP_ITERATIONS = 100;
const COOLDOWN_MS = 25;

function deterministicBytes(label, index) {
  return crypto.createHash("sha256").update(`${label}:${index}`).digest();
}

function generateSignatures(SecretKey) {
  return Array.from({length: MAX_SIGNATURE_COUNT}, (_, index) => {
    const secretKey = SecretKey.fromKeygen(deterministicBytes("secret", index));
    return secretKey.sign(deterministicBytes("message", index));
  });
}

function measure(fn, signatures, iterations) {
  for (let i = 0; i < WARMUP_ITERATIONS; i++) fn(signatures);
  globalThis.gc?.();

  let result;
  const start = process.hrtime.bigint();
  for (let i = 0; i < iterations; i++) result = fn(signatures);
  const elapsed = process.hrtime.bigint() - start;

  if (result === undefined) throw Error("Aggregation did not return a signature");
  return Number(elapsed) / iterations / 1_000;
}

function median(values) {
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function fitLine(xs, ys) {
  const count = xs.length;
  const sumX = xs.reduce((sum, value) => sum + value, 0);
  const sumY = ys.reduce((sum, value) => sum + value, 0);
  const sumXX = xs.reduce((sum, value) => sum + value * value, 0);
  const sumXY = xs.reduce((sum, value, index) => sum + value * ys[index], 0);
  const denominator = count * sumXX - sumX * sumX;
  const slope = (count * sumXY - sumX * sumY) / denominator;
  return {intercept: (sumY - slope * sumX) / count, slope};
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function equalBytes(left, right) {
  return Buffer.from(left).equals(Buffer.from(right));
}

const lodestarSignatures = generateSignatures(LodestarSecretKey);
const blstSignatures = generateSignatures(BlstSecretKey);
const rows = [];

for (const count of COUNTS) {
  const lodestarInput = lodestarSignatures.slice(0, count);
  const blstInput = blstSignatures.slice(0, count);
  const iterations = Math.max(MIN_ITERATIONS, Math.floor(TARGET_AGGREGATED_SIGNATURES / count));
  const samples = {checked: [], unchecked: [], blst: []};

  const checkedBytes = aggregateCheckedSignatures(lodestarInput).toBytes();
  const uncheckedBytes = aggregateUncheckedSignatures(lodestarInput).toBytes();
  const blstBytes = aggregateBlstSignatures(blstInput).toBytes();
  if (!equalBytes(checkedBytes, uncheckedBytes) || !equalBytes(checkedBytes, blstBytes)) {
    throw Error(`Implementations produced different aggregates for ${count} signatures`);
  }

  const measurements = [
    ["checked", aggregateCheckedSignatures, lodestarInput],
    ["unchecked", aggregateUncheckedSignatures, lodestarInput],
    ["blst", aggregateBlstSignatures, blstInput],
  ];

  for (let sample = 0; sample < SAMPLE_COUNT; sample++) {
    for (let index = 0; index < measurements.length; index++) {
      const [implementation, fn, signatures] = measurements[(sample + index) % measurements.length];
      await sleep(COOLDOWN_MS);
      samples[implementation].push(measure(fn, signatures, iterations));
    }
  }

  const checkedUs = median(samples.checked);
  const uncheckedUs = median(samples.unchecked);
  const blstUs = median(samples.blst);
  rows.push({
    count,
    iterations,
    checkedUs,
    uncheckedUs,
    blstUs,
    checkOverheadUs: checkedUs - uncheckedUs,
    checkedVsBlstUs: checkedUs - blstUs,
  });
}

console.table(
  rows.map(({count, iterations, checkedUs, uncheckedUs, blstUs, checkOverheadUs, checkedVsBlstUs}) => ({
    signatures: count,
    iterations,
    "checked us/op": checkedUs.toFixed(3),
    "unchecked us/op": uncheckedUs.toFixed(3),
    "@chainsafe/blst us/op": blstUs.toFixed(3),
    "check overhead us/op": checkOverheadUs.toFixed(3),
    "checked - blst us/op": checkedVsBlstUs.toFixed(3),
  })),
);

const checkFit = fitLine(
  rows.map(({count}) => count),
  rows.map(({checkOverheadUs}) => checkOverheadUs),
);
const blstFit = fitLine(
  rows.map(({count}) => count),
  rows.map(({checkedVsBlstUs}) => checkedVsBlstUs),
);
console.log(
  `Fitted type-check overhead: ${checkFit.intercept.toFixed(3)} us/call + ${(checkFit.slope * 1_000).toFixed(2)} ns/signature`,
);
console.log(
  `Fitted checked-vs-blst delta: ${blstFit.intercept.toFixed(3)} us/call + ${(blstFit.slope * 1_000).toFixed(2)} ns/signature`,
);
