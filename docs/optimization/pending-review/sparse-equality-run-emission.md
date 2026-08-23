# Optimization proposal: emit sparse equality runs as ranges

Status: pending review. This proposal is based on static analysis; no benchmarks were run.

## Summary

Coalesce consecutive selected sparse matches before calling the shared append helper. Reconstruction in
[`tryAppendSparseMatchDiff`](../../../src/algorithm/sparse-match.ts) currently emits each chosen match as a separate
one-token equality. [`diffTokens`](../../../src/algorithm/myers.ts) normalizes consecutive equalities, but it does so by
slicing the first token and pushing every later token one at a time.

Detecting runs in the already reconstructed LCS can replace those repeated calls and array growth with one equality
range append.

## Current emission

For each selected match record, sparse reconstruction:

1. appends the deletion gap before the match;
2. appends the insertion gap before the match;
3. appends an equality of length one; and
4. advances both source offsets by one.

When the next match is immediately consecutive in both inputs, both gaps are empty. The equality append still enters the
helper and pushes one more token into the previous equality payload.

## Proposed emission

Walk the selected match records with an indexed loop. At one match:

1. append the deletion and insertion gaps from the previous offsets;
2. remember the match's original `before` and `after` offsets;
3. advance over later records while both offsets increase by exactly one; and
4. append one equality range covering the complete consecutive run.

Then resume from the first nonconsecutive record. The run uses the `before` array as the equality source, matching the
current core convention.

This optimization is independent of [Compact sparse predecessor IDs](compact-sparse-record-ids.md). Benchmark range
emission before combining it with record-buffer reuse.

## Correctness and ownership

Every coalesced pair is already part of the chosen LCS and is consecutive in both source coordinate systems. Replacing
its one-token appends with one range does not change the selected matches, edit gaps, tuple order, or reconstruction.
The shared append helper still creates a fresh equality token array with `slice`.

## Expected benefit

Long common runs in a sparse-selected diff use one append call and one slice per run instead of one append per token.
Inputs whose selected matches are isolated add only the run-contiguity comparisons and otherwise retain the current
emission shape.

## Risks

- Consecutiveness must be checked in both original `before` and `after` coordinates, especially when the shorter index
  is `before` and record coordinates are translated.
- The loop must leave the first nonconsecutive record for the next gap emission.
- Very short or isolated-match outputs may regress from the added lookahead.

## Later validation

- Compare exact output with the current sparse emitter, including ambiguous LCS placements.
- Cover one match, one long run, several runs, isolated matches, and translated shorter-`before` indexing.
- Retain exhaustive shortestness, normalization, reconstruction, and ownership checks.
- Measure forced and adaptive sparse inputs with long runs, isolated reversed matches, and mixed run lengths.
- Count append calls and result-array growth in addition to end-to-end time.
