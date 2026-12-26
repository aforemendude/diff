import { beforeAll, describe, test } from 'vitest';
import { cleanupEfficiency } from '../../src/cleanup.js';
import { diffGraphemes } from '../../src/grapheme.js';
import {
  REPRESENTATIVE_CALL_COUNT,
  benchmarkOptions,
  defaultEfficiencyCleanupOptions,
  defaultGraphemeDiffOptions,
  runWorkloadSchedule,
} from './helpers/options.js';
import { validateCleanupWorkload } from './helpers/preflight.js';
import {
  createRepresentativeGraphemeWorkloadSet,
  representativeSentenceCountScales,
} from './workloads/representative-graphemes.js';

const { schedule, workloads } = createRepresentativeGraphemeWorkloadSet(
  representativeSentenceCountScales.efficiencyCleanup,
);

beforeAll(() => {
  if (workloads.length !== 100 || schedule.length !== REPRESENTATIVE_CALL_COUNT) {
    throw new Error('Representative efficiency-cleanup benchmark has an unexpected schedule size');
  }
  for (const workload of workloads) {
    validateCleanupWorkload(
      workload,
      (diffs) => cleanupEfficiency(diffs, defaultEfficiencyCleanupOptions),
      'cleanupEfficiency',
    );
  }
});

describe('representative diffGraphemes and cleanupEfficiency workload', () => {
  const name = '1,000 composed calls across a deterministic prose and mixed-Unicode mix';

  test(name, async ({ bench }) => {
    await bench(name, () =>
      runWorkloadSchedule(schedule, (workload) =>
        cleanupEfficiency(
          diffGraphemes(workload.before, workload.after, defaultGraphemeDiffOptions),
          defaultEfficiencyCleanupOptions,
        ),
      ),
    ).run(benchmarkOptions);
  });
});
