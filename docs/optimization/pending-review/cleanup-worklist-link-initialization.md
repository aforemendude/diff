# Optimization proposal: elide worklist sentinel fills

Status: pending review. This proposal is based on static analysis; no benchmarks were run.

## Summary

Remove the full-capacity `fill(-1)` calls when allocating and growing the cleanup worklist's link table.
[`CleanupWorklist`](../../../src/cleanup/worklist.ts) uses `-1` as its missing-node sentinel, but every link pair that
can become reachable is explicitly written before it is read.

Typed arrays are already zero-initialized by the runtime, so the current fill adds another complete memory write without
providing observable state to a live node.

## Current initialization

`ensureLinked` allocates an `Int32Array`, fills its entire capacity with `NO_NODE`, and then writes both links for every
existing entry.

`growLinks` allocates a larger zeroed array, fills the whole new capacity with `NO_NODE`, and copies the old links.
Later, `insertEntryAfter` writes both fields for an allocated node before connecting it to the live list.

Removed nodes are already cleared explicitly by `remove`.

## Proposed invariant

Remove both full-buffer fills and document this rule:

> A link pair is read only for a live node. Both fields of a new node are initialized before the node is made live.

The constructor path continues to write both links for every initial entry. Insertion continues to write previous and
next before updating neighboring nodes. Removal can retain its explicit sentinel writes because those slots were once
live and clearing them helps tests and future diagnostics.

## Expected benefit

The change removes one native pass over the complete reserved capacity whenever cleanup first switches to linked storage
or grows it. Above the minimum eight-node capacity, equality replacement reserves about twice the initial node count, so
much of the filled tail is otherwise never read.

The runtime's mandatory zero initialization remains; this proposal only avoids overwriting every cell a second time.

## Correctness

No public result or traversal observes unused capacity. Existing node IDs, growth policy, insertion order, removal,
flattening, and ownership remain unchanged.

## Risks

- A future free-list or slot-reuse design could read an uninitialized pair and would need to restore explicit writes.
- An overlooked diagnostic that inspects unused capacity may currently rely on `-1`.
- The saved write may be insignificant on runtimes that optimize or lazily back large fills.

## Later validation

- Exercise first removal, head insertion, tail insertion, multiple growths, and removal after growth.
- Retain generated differential semantic and efficiency cleanup tests.
- Add a test-only link invariant check that follows only live nodes and detects cycles or references to unused entries.
- Instrument calls to `Int32Array.prototype.fill` and requested capacities.
- Measure geometric shift and equality chains on supported Node.js and browser engines.
