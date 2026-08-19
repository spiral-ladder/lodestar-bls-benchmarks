# lodestar-bls-benchmarks

Benchmark comparison of BLS operations between two Node.js native bindings:

- [`@chainsafe/lodestar-z`](https://github.com/ChainSafe/lodestar-z) — Zig NAPI bindings
- [`@chainsafe/blst`](https://github.com/ChainSafe/blst-ts) — Rust napi-rs bindings to blst

Both are benchmarked with [`@chainsafe/benchmark`](https://github.com/ChainSafe/benchmark) across:

- `aggregatePublicKeys`
- `aggregateSignatures`
- `aggregateVerify`
- `verifyMultipleAggregateSignatures`
- `aggregateWithRandomness`
- `asyncAggregateWithRandomness`

Extracted from [`bindings/perf/blst.test.ts`](https://github.com/ChainSafe/lodestar-z/blob/c60f2a9dae9b131b716e802e22c6d37c850d6dd8/bindings/perf/blst.test.ts) in lodestar-z.

## Usage

The full benchmark compares the installed packages. It requires Node.js 22.18 or newer and pnpm 10.

```bash
pnpm install
pnpm bench
```

## Checked versus unchecked signature aggregation

The focused repro compares these implementations:

1. Lodestar-z with N-API class type-tag checks.
2. Lodestar-z without N-API class type-tag checks.
3. `@chainsafe/blst`.

The unchecked function is in Lodestar-z commit [`4af6cfab`](https://github.com/ChainSafe/lodestar-z/commit/4af6cfab79a3b1a150bd19af23ecd709e9877e0e). Use that commit and keep both repositories in the same parent directory:

```text
workspace/
  lodestar-z/
  lodestar-bls-benchmarks/
```

Install Zig 0.16.0, Node.js 22.18 or newer, and pnpm 10. Then run these commands:

```bash
cd workspace/lodestar-z
jj git fetch
jj new 'bing/aggregate-signatures-repro@origin'
zig build build-lib:bindings -Doptimize=ReleaseSafe -Dpreset=mainnet

cd ../lodestar-bls-benchmarks
pnpm install
pnpm repro:aggregate-signatures
```

The repro reads `../lodestar-z/zig-out/lib/bindings.node` directly. It verifies that all three implementations produce the same aggregate. It then runs all three through `@chainsafe/benchmark` with deterministic inputs.

## Sample output

On a MacBook M2 Pro:

```console
  aggregatePublicKeys
    ✔ aggregatePublicKeys lodestar-z  1 keys                              781250.0 ops/s    1.280000 us/op        -       4049 runs   1.90 s
    ✔ aggregatePublicKeys @chainsafe/blst  1 keys                          1310616 ops/s    763.0000 ns/op        -       1360 runs  0.881 s
    ✔ aggregatePublicKeys lodestar-z  8 keys                              105474.1 ops/s    9.481000 us/op        -        482 runs   3.00 s
    ✔ aggregatePublicKeys @chainsafe/blst  8 keys                         141582.9 ops/s    7.063000 us/op        -        174 runs   2.02 s
    ✔ aggregatePublicKeys lodestar-z  32 keys                             52175.73 ops/s    19.16600 us/op        -         19 runs   1.74 s
    ✔ aggregatePublicKeys @chainsafe/blst  32 keys                        53304.90 ops/s    18.76000 us/op        -         46 runs   2.05 s
    ✔ aggregatePublicKeys lodestar-z  128 keys                            14006.78 ops/s    71.39400 us/op        -         22 runs   2.62 s
    ✔ aggregatePublicKeys @chainsafe/blst  128 keys                       14607.92 ops/s    68.45600 us/op        -         31 runs   3.03 s
    ✔ aggregatePublicKeys lodestar-z  256 keys                            5568.921 ops/s    179.5680 us/op        -         14 runs   3.06 s
    ✔ aggregatePublicKeys @chainsafe/blst  256 keys                       6490.514 ops/s    154.0710 us/op        -         14 runs   3.01 s

  aggregateSignatures
    ✔ aggregateSignatures lodestar-z  1 sigs                              555247.1 ops/s    1.801000 us/op        -       2104 runs   1.20 s
    ✔ aggregateSignatures @chainsafe/blst  1 sigs                          1183432 ops/s    845.0000 ns/op        -       5711 runs   2.50 s
    ✔ aggregateSignatures lodestar-z  8 sigs                              81632.65 ops/s    12.25000 us/op        -        104 runs   1.81 s
    ✔ aggregateSignatures @chainsafe/blst  8 sigs                         79007.66 ops/s    12.65700 us/op        -        470 runs   2.94 s
    ✔ aggregateSignatures lodestar-z  32 sigs                             24367.07 ops/s    41.03900 us/op        -         73 runs   2.39 s
    ✔ aggregateSignatures @chainsafe/blst  32 sigs                        23913.15 ops/s    41.81800 us/op        -        122 runs   3.00 s
    ✔ aggregateSignatures lodestar-z  128 sigs                            6667.956 ops/s    149.9710 us/op        -         19 runs   2.47 s
    ✔ aggregateSignatures @chainsafe/blst  128 sigs                       6982.460 ops/s    143.2160 us/op        -         16 runs   2.30 s
    ✔ aggregateSignatures lodestar-z  256 sigs                            3351.959 ops/s    298.3330 us/op        -         15 runs   3.04 s
    ✔ aggregateSignatures @chainsafe/blst  256 sigs                       3409.130 ops/s    293.3300 us/op        -         14 runs   3.02 s

  aggregateVerify
    ✔ aggregateVerify lodestar-z  3 sets                                  1213.679 ops/s    823.9410 us/op        -        157 runs   1.49 s
    ✔ aggregateVerify @chainsafe/blst  3 sets                             1524.895 ops/s    655.7830 us/op        -        174 runs   1.65 s
    ✔ aggregateVerify lodestar-z  8 sets                                  1146.629 ops/s    872.1220 us/op        -        160 runs   2.12 s
    ✔ aggregateVerify @chainsafe/blst  8 sets                             1179.080 ops/s    848.1190 us/op        -        108 runs   1.92 s
    ✔ aggregateVerify lodestar-z  32 sets                                 555.5549 ops/s    1.800002 ms/op        -         17 runs   1.75 s
    ✔ aggregateVerify @chainsafe/blst  32 sets                            622.8756 ops/s    1.605457 ms/op        -         41 runs   2.08 s
    ✔ aggregateVerify lodestar-z  64 sets                                 321.2276 ops/s    3.113058 ms/op        -         41 runs   2.67 s
    ✔ aggregateVerify @chainsafe/blst  64 sets                            373.1700 ops/s    2.679744 ms/op        -         21 runs   2.10 s
    ✔ aggregateVerify lodestar-z  128 sets                                163.0677 ops/s    6.132424 ms/op        -         26 runs   3.05 s
    ✔ aggregateVerify @chainsafe/blst  128 sets                           195.1283 ops/s    5.124833 ms/op        -          9 runs   2.05 s

  verifyMultipleAggregateSignatures
    ✔ lodestar-z  3 sets                                                  1084.237 ops/s    922.3080 us/op        -        101 runs   1.31 s
    ✔ @chainsafe/blst  3 sets                                             1087.303 ops/s    919.7070 us/op        -        151 runs   1.40 s
    ✔ lodestar-z  8 sets                                                  992.0576 ops/s    1.008006 ms/op        -        180 runs   2.22 s
    ✔ @chainsafe/blst  8 sets                                             999.9880 ops/s    1.000012 ms/op        -         79 runs   1.82 s
    ✔ lodestar-z  32 sets                                                 459.5392 ops/s    2.176093 ms/op        -         24 runs   1.86 s
    ✔ @chainsafe/blst  32 sets                                            459.9901 ops/s    2.173960 ms/op        -         41 runs   2.10 s
    ✔ lodestar-z  64 sets                                                 279.4414 ops/s    3.578568 ms/op        -         17 runs   2.00 s
    ✔ @chainsafe/blst  64 sets                                            286.3804 ops/s    3.491859 ms/op        -         33 runs   2.45 s
    ✔ lodestar-z  128 sets                                                148.9078 ops/s    6.715566 ms/op        -          5 runs   1.88 s
    ✔ @chainsafe/blst  128 sets                                           154.0928 ops/s    6.489595 ms/op        -          7 runs   1.96 s

  aggregateWithRandomness
    ✔ aggregateWithRandomness lodestar-z (sync)  1 sets                   6169.374 ops/s    162.0910 us/op        -        378 runs  0.746 s
    ✔ aggregateWithRandomness @chainsafe/blst  1 sets                     5353.290 ops/s    186.8010 us/op        -        722 runs  0.977 s
    ✔ aggregateWithRandomness lodestar-z (sync)  8 sets                   1135.664 ops/s    880.5420 us/op        -         53 runs   1.71 s
    ✔ aggregateWithRandomness @chainsafe/blst  8 sets                     1280.457 ops/s    780.9710 us/op        -        109 runs   1.91 s
    ✔ aggregateWithRandomness lodestar-z (sync)  32 sets                  335.4752 ops/s    2.980846 ms/op        -         64 runs   2.51 s
    ✔ aggregateWithRandomness @chainsafe/blst  32 sets                    412.3149 ops/s    2.425331 ms/op        -         39 runs   2.09 s
    ✔ aggregateWithRandomness lodestar-z (sync)  64 sets                  181.8900 ops/s    5.497828 ms/op        -          9 runs   1.82 s
    ✔ aggregateWithRandomness @chainsafe/blst  64 sets                    219.8046 ops/s    4.549495 ms/op        -          9 runs   1.79 s
    ✔ aggregateWithRandomness lodestar-z (sync)  128 sets                 97.17379 ops/s    10.29084 ms/op        -          5 runs   1.88 s
    ✔ aggregateWithRandomness @chainsafe/blst  128 sets                   113.4048 ops/s    8.817972 ms/op        -          9 runs   2.08 s

  asyncAggregateWithRandomness
    ✔ asyncAggregateWithRandomness lodestar-z  1 sets                     5467.229 ops/s    182.9080 us/op        -        535 runs   1.10 s
    ✔ asyncAggregateWithRandomness @chainsafe/blst  1 sets                4892.607 ops/s    204.3900 us/op        -        840 runs   1.09 s
    ✔ asyncAggregateWithRandomness lodestar-z  8 sets                     1380.577 ops/s    724.3350 us/op        -        216 runs   2.32 s
    ✔ asyncAggregateWithRandomness @chainsafe/blst  8 sets                1264.707 ops/s    790.6970 us/op        -        157 runs   2.12 s
    ✔ asyncAggregateWithRandomness lodestar-z  32 sets                    410.7093 ops/s    2.434812 ms/op        -         43 runs   2.15 s
    ✔ asyncAggregateWithRandomness @chainsafe/blst  32 sets               417.7807 ops/s    2.393600 ms/op        -         29 runs   1.95 s
    ✔ asyncAggregateWithRandomness lodestar-z  64 sets                    216.2182 ops/s    4.624958 ms/op        -          9 runs   1.79 s
    ✔ asyncAggregateWithRandomness @chainsafe/blst  64 sets               218.9001 ops/s    4.568294 ms/op        -         13 runs   1.92 s
    ✔ asyncAggregateWithRandomness lodestar-z  128 sets                   111.4787 ops/s    8.970325 ms/op        -          5 runs   1.85 s
    ✔ asyncAggregateWithRandomness @chainsafe/blst  128 sets              113.5739 ops/s    8.804841 ms/op        -          5 runs   1.87 s
```

For aggregate signatures only:

```text
src/aggregateSignatures.repro.test.ts
  aggregateSignatures checked vs unchecked
    ✔ aggregateSignatures lodestar-z checked  1 sigs                       1184834 ops/s    844.0000 ns/op   x1.017     831835 runs   1.13 s
    ✔ aggregateSignatures lodestar-z unchecked  1 sigs                     1250000 ops/s    800.0000 ns/op   x1.038     316517 runs  0.404 s
    ✔ aggregateSignatures @chainsafe/blst  1 sigs                          1250000 ops/s    800.0000 ns/op   x1.124    1141942 runs   1.52 s
    ✔ aggregateSignatures lodestar-z checked  8 sigs                      76213.70 ops/s    13.12100 us/op   x1.112     147246 runs   2.03 s
    ✔ aggregateSignatures lodestar-z unchecked  8 sigs                    80083.29 ops/s    12.48700 us/op   x1.091      84495 runs   1.11 s
    ✔ aggregateSignatures @chainsafe/blst  8 sigs                         82230.08 ops/s    12.16100 us/op   x1.000     102764 runs   1.31 s
    ✔ aggregateSignatures lodestar-z checked  32 sigs                     24752.48 ops/s    40.40000 us/op   x1.004      14546 runs  0.606 s
    ✔ aggregateSignatures lodestar-z unchecked  32 sigs                   26222.63 ops/s    38.13500 us/op   x1.005       7544 runs  0.303 s
    ✔ aggregateSignatures @chainsafe/blst  32 sigs                        25861.85 ops/s    38.66700 us/op   x1.009      10024 runs  0.404 s
    ✔ aggregateSignatures lodestar-z checked  128 sigs                    6467.594 ops/s    154.6170 us/op   x1.013       1606 runs  0.303 s
    ✔ aggregateSignatures lodestar-z unchecked  128 sigs                  6926.791 ops/s    144.3670 us/op   x1.012       1707 runs  0.303 s
    ✔ aggregateSignatures @chainsafe/blst  128 sigs                       6946.422 ops/s    143.9590 us/op   x0.999       1741 runs  0.303 s
    ✔ aggregateSignatures lodestar-z checked  256 sigs                    3216.189 ops/s    310.9270 us/op   x1.024       1299 runs  0.510 s
    ✔ aggregateSignatures lodestar-z unchecked  256 sigs                  3413.226 ops/s    292.9780 us/op   x0.984       1722 runs  0.611 s
    ✔ aggregateSignatures @chainsafe/blst  256 sigs                       3474.551 ops/s    287.8070 us/op   x1.001       1051 runs  0.407 s
```
