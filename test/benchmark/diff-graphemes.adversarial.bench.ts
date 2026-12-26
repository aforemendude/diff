import { beforeAll, describe, test } from 'vitest';
import { diffGraphemes } from '../../src/grapheme.js';
import { benchmarkOptions, defaultGraphemeDiffOptions } from './helpers/options.js';
import { validateGraphemeWorkload } from './helpers/preflight.js';
import { adversarialGraphemeCount, adversarialGraphemeWorkload } from './workloads/adversarial-diff-graphemes.js';

beforeAll(() => validateGraphemeWorkload(adversarialGraphemeWorkload));

describe('adversarial diffGraphemes workload', () => {
  const name = `one call with ${adversarialGraphemeCount.toLocaleString('en-US')} disjoint graphemes per side`;

  test(name, async ({ bench }) => {
    await bench(
      name,
      () =>
        void diffGraphemes(
          adversarialGraphemeWorkload.before,
          adversarialGraphemeWorkload.after,
          defaultGraphemeDiffOptions,
        ),
    ).run(benchmarkOptions);
  });
});
