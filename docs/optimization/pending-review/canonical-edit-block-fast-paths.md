# Optimization proposal: canonical edit-block fast paths

Status: pending review. This proposal is based on static analysis; no benchmarks were run.

## Summary

Specialize common already-normalized edit blocks in [`mergeEditBlocks`](../../../src/cleanup/merge-edit-blocks.ts). The
general scanner currently allocates one chunk list per operation present: one for a pure edit and two for a replacement.
It does so even when each operation has only one chunk.

Public diff output can reach cleanup in these canonical shapes, so small per-block costs can repeat across fragmented
documents.

## Proposed fast paths

Track the first nonempty deletion and insertion directly and allocate a chunk list only when a second chunk of that
operation appears.

After the complete block has been scanned so transparent empty entries are handled correctly:

1. For one operation with one chunk, append one owned slice directly.
2. For one deletion and one insertion, compare their token arrays directly rather than through chunk cursors.
3. If their first tokens differ, the common prefix is zero.
4. If their last tokens also differ, the common suffix is zero and the two owned edit slices can be emitted immediately.
5. Otherwise, use direct-array prefix/suffix helpers and preserve the current nonoverlap cap.

Promote the saved single chunks into chunk arrays only for split operations, reordered blocks with multiple chunks, or
prefix/suffix matches that cross chunk boundaries. Keep the existing general path as the fallback.

## Correctness and ownership

The fast paths run only after skipping empty entries and identifying the complete maximal edit block. They must retain
canonical deletion-before-insertion output even if public input supplied insertion first.

Every surviving token array is still copied once into cleanup-owned storage. Prefix and suffix factoring, empty-range
omission, adjacent-operation coalescing, and projection preservation remain unchanged.

## Expected benefit

Single edits avoid both a chunk-list allocation and a second loop over that list. Canonical replacements avoid two
chunk-list allocations and generic cursor state. Endpoint mismatches make the common no-factor replacement path
constant-time before payload copying.

## Risks

- Empty equalities inside a raw edit block are transparent and must not select a shortcut too early.
- Reversed insertion/deletion input order still needs canonical output order.
- Prefix and suffix must never overlap, including identical deletion and insertion payloads.
- Extra branches can regress highly irregular blocks that always fall back.

## Later validation

- Differentially compare the specialized and general functions over generated raw edit blocks.
- Cover empty entries, adjacent same operations, reversed operation order, and split chunks.
- Cover no common edge, prefix only, suffix only, both edges, identical payloads, and cross-chunk factoring.
- Retain frozen-input and distinct-output ownership assertions.
- Measure representative composed cleanup, short canonical replacements, and fragmented fallback-heavy inputs.
