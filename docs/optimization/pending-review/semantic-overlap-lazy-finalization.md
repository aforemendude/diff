# Optimization proposal: lazy semantic-overlap finalization

Status: pending review. This proposal is based on static analysis; no benchmarks were run.

## Summary

Keep the already owned semantic-cleanup result when no substantial edit overlap is extracted, and compact only when a
rewrite can have disturbed normalization. The current [`extractOverlaps`](../../../src/cleanup/semantic.ts) always
allocates another top-level array and pushes every tuple into it.
[`cleanupSemanticCore`](../../../src/cleanup/semantic.ts) then always calls
[`compactOwned`](../../../src/cleanup/common.ts), even when neither pass changed the structure.

## Current cost

After worklist cleanup and lossless placement:

1. `extractOverlaps` creates a fresh `result` array;
2. every tuple is pushed into it, including inputs that have no adjacent deletion/insertion pair;
3. KMP overlap checks may find no qualifying overlap; and
4. `compactOwned` walks the full array again.

The `working` array and all of its entries are already exclusively owned by the public call. Rewrapping an unchanged
sequence is not needed for ownership.

## Proposed lazy path

Have `extractOverlaps` scan the owned input without allocating an output. At the first accepted overlap:

- allocate an output and copy only the already scanned tuple references;
- append the transformed deletion/equality/insertion ranges; and
- continue the existing left-to-right extraction logic.

If no overlap is accepted, return the original owned array by identity.

Make `cleanupSemanticLossless` report whether a move removed a boundary equality or otherwise created a possible empty
entry or adjacent equal operation. Have overlap extraction report the same normalization condition for empty overlap
remainders. Call `compactOwned` only when one of those flags is set.

An alternative is to return a small internal record containing the array and a `needsCompaction` flag. That keeps the
decision explicit and avoids inferring it from array identity.

The flag must be sticky across the complete pipeline: once any placement or overlap can require compaction, a later
rewrite cannot clear it. After the first accepted overlap, subsequent pair detection must continue to inspect the last
emitted tuple, including the effect of an exhausted transformed remainder, exactly as the current `result` array does.

## Correctness and ownership

Returning `working` is safe because `CleanupWorklist` established fresh tuples and token arrays before semantic
placement. The proposal must not return any public input array or tuple.

Overlap direction, the half-length acceptance threshold, tuple order, and token slicing remain unchanged. Compaction is
skipped only when the preceding passes prove that the array is already normalized.

## Expected benefit

The no-overlap path avoids one top-level allocation and one full compaction pass. Fragmented semantic diffs with many
small tuples are the main workload to evaluate, while accepted-overlap cases retain nearly the current work.

## Risks

- A placement that exhausts its left or right equality can expose adjacent operations and must set the dirty flag.
- An accepted overlap can produce an empty deletion or insertion remainder.
- Multiple independent overlaps must continue to see the previously emitted transformed tuple.
- Identity-based shortcuts must not weaken repeated-call ownership guarantees.

## Later validation

- Compare exact output with the current pipeline over generated valid diffs.
- Cover forward, reverse, equal-size, exact-half, rejected, and multiple independent overlaps.
- Cover exhausted left and right equalities followed by same- and different-operation edits.
- Retain frozen-input, repeated-call, empty-result, and deep ownership assertions.
- Measure allocation counts, heap pressure, representative semantic cleanup, and large fragmented no-overlap inputs.
