# Optimization proposal: restrict post-elimination shift cleanup to dirty regions

Status: pending review. This proposal is based on static analysis; no benchmarks were run.

## Summary

Resume the second merge-shift pass at the earliest region changed by equality elimination instead of scanning the entire
worklist from the beginning. Both cleanup cores already complete a full
[`cleanupShifts`](../../../src/cleanup/worklist.ts) pass before eliminating semantic or efficiency equalities.

When at least one equality changes, [`cleanupChanged`](../../../src/cleanup/worklist.ts) locally normalizes the affected
blocks and then invokes another whole-list shift scan. A long stable prefix is therefore revisited even though it was
already proven shift-stable and was not modified.

## First-stage proposal

Extend `cleanupShifts` with an internal starting cursor. Before normalizing any changed block, put the changed node IDs
in a temporary membership set and traverse the live list from `firstIndex`. At the first changed node, walk left through
its current maximal edit block and retain the preceding outer equality, or a dedicated head sentinel when the block
starts the list.

That outer equality is the stable anchor. `normalizeBlock` can grow it by merging a factored equality, but it cannot
remove it as an edit node because its operation differs from the block. The existing worklist proof also applies:
growing an equality cannot make an edit strictly to its left newly satisfy a prefix or suffix shift that previously
failed. After all changed blocks are normalized, start the final shift pass at the first edit at or after this anchor.

Do not choose an anchor with a numeric minimum. Node IDs are stable allocation IDs, not list-order keys after
insertions. If a future normalization rule can remove the preceding outer equality, this scheme must be revised rather
than falling back to a stale ID.

The initial version may scan from the earliest dirty region through the end. That captures stable-prefix savings without
introducing the complexity of stopping and restarting around multiple dirty islands.

## Possible later extension

If the one-anchor version is beneficial, use a deduplicated queue of dirty regions. Process regions left to right and
expand or merge queued bounds when `normalizeBlock` joins them. This could skip stable suffixes and gaps, but it needs a
stronger scheduling proof.

## Correctness requirements

Equality elimination can backtrack, so `changedNodes` is not guaranteed to be in list order. Normalization can remove
changed nodes or merge two regions. Finding the anchor by live-list traversal before normalization avoids relying on
changed-node order, while retaining the preceding outer equality avoids relying on a node inside the rewritten block.

The safe anchor must include the preceding equality/edit boundary needed by both left-shift and right-shift rules. Once
started, the existing left-to-right rule order and local resumption behavior remain unchanged.

## Expected benefit

Large diffs with a long stable prefix and a few eliminated equalities near the end avoid a second traversal of that
prefix. Existing chained-equality stress fixtures begin near the front, so a dedicated offset-position workload is
needed to expose the opportunity.

## Risks

- Future factoring rules could invalidate the outer-equality stability proof.
- Dirty regions can merge after normalization.
- A local change can create a shift at its immediate left boundary.
- A region queue may add more bookkeeping than one final linear scan for ordinary inputs.

## Later validation

- Differentially compare exact output with the current whole-list second pass.
- Cover one dirty equality after a long prefix, several separated dirty islands, and a long stable suffix.
- Cover semantic and efficiency backtracking cascades whose changed-node order is not monotonic.
- Cover normalization that removes anchors, joins dirty regions, or cancels a whole edit block.
- Measure position-sensitive geometric inputs and retain the existing chain benchmarks as regression guardrails.
