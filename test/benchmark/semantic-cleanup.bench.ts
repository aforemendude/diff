import { beforeAll, describe, test } from 'vitest';
import { cleanupSemantic } from '../../src/cleanup.js';
import { diffGraphemes } from '../../src/grapheme.js';
import {
  REPRESENTATIVE_CALL_COUNT,
  benchmarkOptions,
  defaultGraphemeDiffOptions,
  defaultSemanticCleanupOptions,
  runWorkloadSchedule,
} from './helpers/options.js';
import { validateCleanupWorkload } from './helpers/preflight.js';
import {
  createRepresentativeGraphemeWorkloadSet,
  representativeSentenceCountScales,
} from './workloads/representative-graphemes.js';

const cleanup = (diffs: Parameters<typeof cleanupSemantic>[0]) => cleanupSemantic(diffs, defaultSemanticCleanupOptions);
const { schedule, workloads } = createRepresentativeGraphemeWorkloadSet(
  representativeSentenceCountScales.semanticCleanup,
);

beforeAll(() => {
  if (workloads.length !== 100 || schedule.length !== REPRESENTATIVE_CALL_COUNT) {
    throw new Error('Representative semantic-cleanup benchmark has an unexpected schedule size');
  }
  for (const workload of workloads) {
    validateCleanupWorkload(workload, cleanup, 'cleanupSemantic');
  }
});

describe('representative diffGraphemes and cleanupSemantic workload', () => {
  const name = '1,000 composed calls across a deterministic prose and mixed-Unicode mix';

  test(name, async ({ bench }) => {
    await bench(name, () =>
      runWorkloadSchedule(schedule, (workload) =>
        cleanupSemantic(
          diffGraphemes(workload.before, workload.after, defaultGraphemeDiffOptions),
          defaultSemanticCleanupOptions,
        ),
      ),
    ).run(benchmarkOptions);
  });
});
