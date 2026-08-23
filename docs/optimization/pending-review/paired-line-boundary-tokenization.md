# Optimization proposal: paired line tokenization with boundary trimming

Status: pending review. This proposal is based on static analysis; no benchmarks were run.

## Summary

Scan the two line sources together, materialize their common outer line tokens once, and tokenize only the differing
interiors. [`diffLines`](../../../src/line.ts) currently calls [`tokenizeLines`](../../../src/tokenize/lines.ts)
independently for both complete strings. The core then scans the resulting arrays again to rediscover their maximal
common prefix and suffix.

The [expected input distribution](../../expected-input-distribution.md) gives substantial weight to high-similarity
inputs with localized changes. In that modeled region, unchanged boundary lines can represent most of both arrays.

The rejected [numeric line-token encoding](../final-results/line-token-encoding.md) investigation also measured
post-split common-boundary trimming. That trimming was neutral or regressive on several representative and shifted
inputs. This proposal must therefore demonstrate savings from avoiding duplicate source-range materialization, not
assume that boundary trimming itself is beneficial.

## Proposed design

Add a paired tokenizer specialized to the configured exact delimiter:

1. walk forward over complete line spans while corresponding tokens are equal;
2. walk backward over complete line spans without crossing the forward boundary;
3. materialize common prefix and suffix tokens once from `before`, matching the core's equality source;
4. materialize separate token arrays only for the two remaining interiors;
5. diff the interiors with the selected exact engine; and
6. combine prefix, interior diff, and suffix with an ownership-aware normalizing append helper.

The scanner should compare source ranges without first creating two strings for every unchanged token. Materialize a
token string only after the range is classified as common or belongs to an interior.

Keep the paired path after the existing `optimizeTrivialCases` source shortcuts so equal, one-sided, and insignificant
terminal-delimiter calls retain their current opt-in behavior and validation order.

## Line-contract constraints

The paired tokenizer must exactly reproduce the current `String.prototype.split` semantics adopted by the library:

- `\r`, `\n`, and `\r\n` are exact alternative delimiter configurations, not a general newline class;
- the configured delimiter is absent from tokens;
- exactly one terminal empty segment is discarded;
- empty text has no tokens;
- one delimiter by itself represents one blank-line token; and
- a CRLF delimiter can never be cut between its two code units.

Forward and reverse scans must not overlap. Repeated empty tokens near the end and one insignificant terminal delimiter
need explicit canonicalization before suffix comparison.

## Correctness and ownership

The token-level core already trims the same maximal equal boundaries. Moving that operation into tokenization should
leave the interior engine inputs and shortest-script result equivalent. The combined result must still allocate a fresh
top-level array, tuple, and token array for every entry.

This is distinct from numeric line-token encoding: it keeps string tokens and removes duplicate boundary materialization
before the algorithm rather than mapping every token after a full split.

## Risks

- Native `split` may outperform a JavaScript delimiter scanner on small, dense, or low-similarity inputs.
- Reverse scanning around terminal delimiters and blank lines is easy to get wrong.
- Range comparison can itself become expensive for very long equal line contents.
- A range-capable core wrapper may add complexity to a deliberately small public path.

## Later validation

- Differentially compare paired and independent tokenization for all three delimiters.
- Generate empty text, blank-only text, terminal delimiter runs, mixed newline contents, long lines, and repeated lines.
- Compare exact results under adaptive, Myers, and sparse modes and retain ownership tests.
- Measure localized edits at the beginning, middle, and end; distributed edits; shifts; dense replacements; equal and
  one-sided inputs; and long line contents.
- Record peak memory and test representative browser engines as well as supported Node.js releases.
