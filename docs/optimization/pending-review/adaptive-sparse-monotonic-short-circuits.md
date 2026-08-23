# Optimization proposal: monotonic short-circuits for adaptive sparse selection

Status: pending review. This proposal is based on static analysis; no benchmarks were run.

## Summary

Adaptive mode can reject the sparse engine as soon as partial information proves that the final selector cannot choose
it. The current path completes match-pair counting and, for an admitted workspace, usually completes a length-only LIS
probe before making that decision.

Add monotonic rejection checks to `tryAppendSparseMatchDiff` in
[`sparse-match.ts`](../../../src/algorithm/sparse-match.ts). These checks would preserve the current engine choice:
partial values would be used only to prove rejection, while selecting sparse would still require the same exact LCS
length used today.

The representation-focused companion proposal is [Compact sparse predecessor IDs](compact-sparse-record-ids.md). Measure
the two changes independently before combining them.

## Current cost

After building the shorter-side occurrence index, adaptive mode:

1. scans the longer side to obtain the complete matching-pair count `r`;
2. applies the initial workspace gate;
3. allocates an LIS frontier and visits every matching pair to obtain the exact LCS length `L`; and
4. applies the final work and memory comparison.

Low-distance and duplicate-heavy inputs can pay most of this probing cost before falling back to Myers. The existing
mostly-equal and duplicate-heavy adversarial schedules deliberately include this behavior.

## Proposed short-circuits

### Stop match counting after a proven rejection

For fixed input lengths and distinct-token count, sparse work and memory do not decrease as `r` grows. Among possible
LCS lengths, `L = 0` maximizes the Myers work and memory estimates and is therefore the case most favorable to sparse.
Once a positive partial pair count is already too large for sparse to win even at `L = 0`, the rest of the scanned side
cannot reverse that result.

Precompute the first rejecting pair-count cutoff and compare against it at coarse or geometric milestones. This avoids
calling the full estimator for every token.

### Collect a valid LCS lower bound during the count

An indexed bucket with count one supplies one unambiguous indexed offset. While scanning tokens in increasing order,
accept that offset when it is greater than the last accepted singleton offset. The accepted matches form an increasing
subsequence, so their count is a valid lower bound on `L`. Repeated scanned occurrences cannot add the same indexed
offset twice because it will no longer exceed the previous offset.

If the selector rejects sparse at this lower bound, the exact `L` cannot restore sparse's advantage: a larger `L`
reduces the Myers estimates and increases or retains the sparse estimates.

After the scanned-side count is complete, if the lower bound equals the final `r`, it is already exact because no common
subsequence can contain more matches than there are matching pairs. Equality with a partial pair count is not
sufficient: unscanned tokens can still add pairs and LCS matches. The separate length-only pass can be skipped only
after the final count is known.

### Stop the LIS probe after a proven rejection

The frontier length in `findLcsLength` grows monotonically and is itself a lower bound on the final `L`. Abort the probe
once that lower bound crosses the precomputed rejection cutoff. Exact `L` is needed only while sparse can still win.

## Correctness and selector stability

The proposal does not estimate a favorable outcome. Every early return proves that all possible remaining values make
sparse no better under the existing selector. The current exact LIS probe remains the only path to a sparse selection
unless the lower bound equals `r` and is therefore exact.

The monotonic argument must be documented next to the estimates and rechecked whenever their formulas or margins change.
Saturated estimates must continue to favor Myers.

## Risks

- Repeated estimator calls could cost more than the skipped work; use derived cutoffs or sparse milestone checks.
- Singleton matching must retain strict `===` semantics, including the existing exclusion of non-reflexive values.
- Work, memory, and scan-pass terms have different discontinuities around `r = 0`; do not apply a positive-pair cutoff
  before the first match is observed.
- A future non-monotonic selector term would invalidate the proof and must not be added silently.

## Later validation

- Property-test the singleton lower bound against a dynamic-programming LCS oracle.
- Exhaustively compare baseline and candidate engine choices over small lengths, pair counts, distinct counts, and LCS
  lengths.
- Retain the exact assertions around reversed inputs of length 100 and 101 and the adjacent memory crossover fixtures.
- Measure duplicate-heavy fallback, mostly-equal unique inputs, disjoint inputs, reversed unique inputs, and short
  calls.
- Record occurrence visits and estimator invocations in addition to end-to-end time.
