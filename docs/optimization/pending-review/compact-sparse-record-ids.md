# Optimization proposal: compact sparse predecessor IDs

Status: pending review. This proposal is based on static analysis; no benchmarks were run.

## Summary

Use 32-bit record IDs for ordinary sparse reconstructions and reuse the finished frontier-ID buffer for the selected
chain. The current reconstruction in [`tryAppendSparseMatchDiff`](../../../src/algorithm/sparse-match.ts) stores record
IDs in three `Float64Array` instances even though practical workloads fit the one-based ID in 32 bits.

This change targets sparse workspace size and cache traffic. It does not change the matching-pair traversal, chosen
predecessors, or emitted diff.

The selector-focused companion proposal is
[Monotonic short-circuits for adaptive sparse selection](adaptive-sparse-monotonic-short-circuits.md). Measure the two
changes independently before combining them.

## Current layout

For matching-pair count `r`, frontier capacity `F`, and LCS length `L`, reconstruction allocates:

- two `Uint32Array(r)` coordinate tables;
- one `Float64Array(r)` predecessor table;
- one `Uint32Array(F)` indexed-offset frontier;
- one `Float64Array(F)` record-ID frontier; and
- one `Float64Array(L)` reconstructed-chain table.

The record/frontier/chain portion therefore contributes approximately `16r + 12F + 8L` bytes, including the two
coordinate tables.

## Proposed layout

When `r <= 0xffff_ffff`, use `Uint32Array` for predecessor and frontier record IDs. IDs remain one-based, zero remains
the missing-predecessor sentinel, and the largest encoded ID is `r`.

After the terminal frontier ID has been saved, the frontier is no longer needed for LIS updates. Backtrack the selected
chain into the first `L` cells of `frontierRecordIds`, filling them in forward-emission order. Emit with an indexed
loop, avoiding both the separate chain allocation and typed-array iterator.

Retain the current `Float64Array` representation and error behavior when the theoretical matching-pair count exceeds the
unsigned 32-bit range. The two coordinate tables already make such a reconstruction impractical on ordinary JavaScript
engines; the fallback avoids narrowing the current arithmetic contract rather than claiming practical support. Branch
once around specialized reconstruction helpers rather than adding a type check inside the pair loop.

The common layout becomes approximately `12r + 8F` bytes, a reduction of `4r + 4F + 8L` bytes.

## Selection policy

The first implementation should deliberately retain the current conservative sparse-memory estimates. That leaves
adaptive selection, crossovers, and tuple placement unchanged while measuring the representation change in isolation. If
measurements justify using the lower byte count in selection, update the estimator and crossover fixtures in a separate
change.

## Correctness and ownership

Only integer record IDs change representation. Token coordinates remain in their existing unsigned tables, predecessor
choice is unchanged, and final token arrays are still created by the shared append path. Reusing call-local frontier
storage cannot alias a public result.

## Risks

- The maximum one-based ID and zero sentinel need explicit boundary tests.
- A union-typed helper may produce worse generated code than two specialized helpers.
- Reusing the frontier must begin only after the final frontier entry has been read.
- Retuning estimates at the same time would obscure whether changes come from representation or engine selection.

## Later validation

- Add arithmetic boundary tests without attempting multi-gigabyte allocations.
- Retain the existing 65,537-record reconstruction case and exhaustive shortest-script checks.
- Instrument typed-array constructor types, lengths, and requested bytes.
- Compare exact sparse output before and after the change on ambiguous and duplicate-heavy inputs.
- Measure forced sparse and adaptive reversed/partially-shared workloads, including RSS and array-buffer pressure.
