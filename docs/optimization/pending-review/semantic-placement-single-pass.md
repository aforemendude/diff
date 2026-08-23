# Optimization proposal: single-pass semantic placement traversal

Status: pending review. This proposal is based on static analysis; no benchmarks were run.

## Summary

Combine reachability testing, UTF-16 offset advancement, and boundary scoring in `cleanupSemanticLossless` in
[`semantic.ts`](../../../src/cleanup/semantic.ts). The current candidate-only scorer is already substantially leaner
than a full-region score table, but it still traverses every reachable placement once to find `maximumShift` and again
to score it.

The initial cut offsets are also calculated with token-by-token loops after the same spans have been joined for
`Intl.Segmenter`.

This proposal changes the relative cost of segmentation and scoring. Benchmark it independently from
[Bounded `Intl.Segmenter` reuse](../under-consideration/segmenter-cache.md) before considering a combined
implementation.

## Proposed traversal

Keep the current one-comparison guard that skips segmentation when no alternative placement is reachable. Once that
guard proves at least one alternative:

1. obtain the joined left, edit, and right strings separately, then concatenate them for word segmentation;
2. retain their UTF-16 lengths;
3. obtain both the common-suffix token count and that suffix's UTF-16 length;
4. derive the initial offsets directly;
5. score shift zero; and
6. advance through later shifts in one loop, stopping at the first unequal token while updating both offsets and scores.

If `s` is the common suffix's UTF-16 length, the initial offsets are:

```text
firstOffset  = leftText.length - s
secondOffset = leftText.length + editText.length - s
```

If the common suffix has positive token length `c`, it proves shifts `1` through `c` reachable. When `c` is zero, the
existing no-shift guard proves shift `1` reachable instead. Let `p` be that proven shift count, score shifts `1` through
`p` without repeating their equality checks, then test the comparison at shift `p` before scoring shift `p + 1`.
Continue testing once per later candidate. This boundary is important when the common suffix consumes the complete edit.

## Expected benefit

The change removes one complete pass over the equivalent placements and replaces two offset-initialization scans with
constant-time string-length arithmetic plus suffix-length accounting. It directly targets the existing workload with
millions of equivalent semantic placements and should also reduce work around large isolated edits.

## Correctness

Candidate order and the `score >= bestScore` later-cut tie rule remain unchanged. JavaScript string length is the
required UTF-16 unit, so the derived offsets use the same coordinate system as `Intl.Segmenter`.

The no-shift guard must remain before text joining and word segmentation so unshiftable edits keep their current cheap
path.

## Risks

- Common-suffix token counts and UTF-16 lengths can be confused for multi-code-unit graphemes.
- Starting or stopping one shift too early changes semantic placement.
- A suffix that consumes the entire edit needs explicit handling.
- Joining component strings separately may have engine-specific allocation behavior.

## Later validation

- Differentially compare exact output with the retained full-region reference scorer.
- Cover ZWJ graphemes, combining sequences, CRLF, Thai, and locale-sensitive word boundaries.
- Test zero, one, and many alternatives plus initial, interior, final, and latest-tie winners.
- Cover common suffixes of zero, part, and all of the edit.
- Measure the adversarial equivalent-placement case and representative composed semantic workflow.
