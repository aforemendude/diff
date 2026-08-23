# Optimization proposal: packed Myers task stack

Status: pending review. This proposal is based on static analysis; no benchmarks were run.

## Summary

Replace the object-based work stack in [`diffTokens`](../../../src/algorithm/myers.ts) with fixed-width numeric frames.
Every successful Myers split currently allocates two range objects and may allocate one equality-continuation object.
Highly fragmented diffs can create many short-lived objects even though every task contains only a tag and coordinates.

The source-level experiment in [Myers diagonal-loop load reduction](../final-results/myers-diagonal-loop-loads.md) found
engine- and workload-dependent results. This driver-level micro-optimization needs the same cross-runtime caution even
though it targets allocations rather than recurrence loads.

## Proposed representation

Use a flat `number[]` stack with one fixed frame width. A range frame stores a numeric kind plus `beforeStart`,
`beforeEnd`, `afterStart`, and `afterEnd`. An equality frame uses the same width, with only its source start and end
fields read.

Push frames in exactly the existing reverse execution order:

1. trimmed suffix equality;
2. right range; and
3. left range.

Pop one complete frame at a time and dispatch on the numeric kind. Do not bit-pack coordinates or store them in a signed
typed array: admitted inputs can have coordinates above the signed 32-bit range.

## Expected benefit

The packed form removes per-task object headers, string discriminants, and property loads. It is most likely to help
forced Myers calls with many edit regions. Dense high-distance adaptive inputs often select sparse instead, so the
benchmark must isolate a genuinely task-heavy Myers workload.

## Correctness

This is a driver representation change. Prefix/suffix trimming, bisection, engine selection, task order, append order,
and tie-breaking must remain identical. The work stack remains call-local and nonrecursive.

## Risks

- More numeric pushes and pops can offset the saved object allocation.
- JavaScript arrays may change element representation when coordinates exceed the engine's small-integer range.
- Fixed-width indexing is less readable and makes ordering mistakes easier.

## Later validation

- Retain exhaustive shortestness, pinned tuple placement, deep nonrecursive, and suffix-coalescing tests.
- Exercise coordinates around signed 32-bit boundaries without allocating corresponding source arrays.
- Add a forced-Myers many-hunk workload with geometric hunk counts.
- Compare object allocation, garbage collection, and end-to-end time on Node.js and browser engines.
- Compare against the current object stack in separate fresh processes before combining this change with other Myers
  work.
