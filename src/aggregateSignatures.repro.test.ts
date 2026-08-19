import crypto from "node:crypto";
import {createRequire} from "node:module";
import path from "node:path";
import {bench, describe, setBenchOpts} from "@chainsafe/benchmark";
import {
  SecretKey as BlstSecretKey,
  type Signature as BlstSignature,
  aggregateSignatures as aggregateBlstSignatures,
} from "@chainsafe/blst";

interface LodestarSignature {
  toBytes(compress?: boolean): Uint8Array;
}

interface LodestarSecretKey {
  sign(message: Uint8Array): LodestarSignature;
}

interface LodestarSecretKeyConstructor {
  fromKeygen(seed: Uint8Array): LodestarSecretKey;
}

type AggregateLodestarSignatures = (
  signatures: LodestarSignature[],
  signaturesGroupcheck?: boolean,
) => LodestarSignature;

interface LodestarBindings {
  blst: {
    SecretKey: LodestarSecretKeyConstructor;
    aggregateSignatures: AggregateLodestarSignatures;
    benchmarkAggregateSignaturesUnchecked: AggregateLodestarSignatures;
  };
}

const require = createRequire(import.meta.url);
const lodestarBindingsPath = path.resolve(import.meta.dirname, "../../lodestar-z/zig-out/lib/bindings.node");
const lodestarBindings = require(lodestarBindingsPath) as LodestarBindings;
const LodestarSecretKey = lodestarBindings.blst.SecretKey;
const aggregateCheckedSignatures = lodestarBindings.blst.aggregateSignatures;
const aggregateUncheckedSignatures = lodestarBindings.blst.benchmarkAggregateSignaturesUnchecked;

if (typeof aggregateUncheckedSignatures !== "function") {
  throw Error("The Lodestar-z binary does not export benchmarkAggregateSignaturesUnchecked");
}

const COUNTS = [1, 8, 32, 128, 256];

function deterministicBytes(label: string, index: number): Uint8Array {
  return crypto.createHash("sha256").update(`${label}:${index}`).digest();
}

function generateLodestarSignatures(count: number): LodestarSignature[] {
  return Array.from({length: count}, (_, index) => {
    const secretKey = LodestarSecretKey.fromKeygen(deterministicBytes("secret", index));
    return secretKey.sign(deterministicBytes("message", index));
  });
}

function generateBlstSignatures(count: number): InstanceType<typeof BlstSignature>[] {
  return Array.from({length: count}, (_, index) => {
    const secretKey = BlstSecretKey.fromKeygen(deterministicBytes("secret", index));
    return secretKey.sign(deterministicBytes("message", index));
  });
}

function equalBytes(left: Uint8Array, right: Uint8Array): boolean {
  return Buffer.from(left).equals(Buffer.from(right));
}

for (const count of COUNTS) {
  const lodestarSignatures = generateLodestarSignatures(count);
  const blstSignatures = generateBlstSignatures(count);
  const checked = aggregateCheckedSignatures(lodestarSignatures).toBytes();
  const unchecked = aggregateUncheckedSignatures(lodestarSignatures).toBytes();
  const blst = aggregateBlstSignatures(blstSignatures).toBytes();
  if (!equalBytes(checked, unchecked) || !equalBytes(checked, blst)) {
    throw Error(`Implementations produced different aggregates for ${count} signatures`);
  }
}

describe("aggregateSignatures checked vs unchecked", () => {
  setBenchOpts({
    maxMs: 3_000,
    minRuns: 5,
    maxWarmUpMs: 200,
    maxWarmUpRuns: 100,
    timeoutBench: 5_000,
  });

  for (const count of COUNTS) {
    bench({
      before: () => generateLodestarSignatures(count),
      beforeEach: (signatures) => signatures,
      fn: (signatures) => {
        aggregateCheckedSignatures(signatures);
      },
      id: `aggregateSignatures lodestar-z checked  ${count} sigs`,
    });

    bench({
      before: () => generateLodestarSignatures(count),
      beforeEach: (signatures) => signatures,
      fn: (signatures) => {
        aggregateUncheckedSignatures(signatures);
      },
      id: `aggregateSignatures lodestar-z unchecked  ${count} sigs`,
    });

    bench({
      before: () => generateBlstSignatures(count),
      beforeEach: (signatures) => signatures,
      fn: (signatures) => {
        aggregateBlstSignatures(signatures);
      },
      id: `aggregateSignatures @chainsafe/blst  ${count} sigs`,
    });
  }
});
