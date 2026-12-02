import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBodyMood,
  deriveBodyMood,
  presetRangeDates,
  summarizeAdvancedSettings,
} from '../../src/domain/quickPlanState.js';

test('deriveBodyMood maps normal, tired, and care states including edge cases', () => {
  assert.equal(deriveBodyMood(null), 'normal');
  assert.equal(deriveBodyMood(undefined), 'normal');
  assert.equal(deriveBodyMood({}), 'normal');
  assert.equal(
    deriveBodyMood({
      healthStatus: 'unrestricted',
      recoveryState: 'normal',
      sorenessRegions: [],
      sorenessImpact: 'unknown',
    }),
    'normal',
  );

  // Tired cases
  assert.equal(deriveBodyMood({ recoveryState: 'reduce', healthStatus: 'unrestricted' }), 'tired');
  assert.equal(
    deriveBodyMood({ recoveryState: 'normal', sorenessRegions: ['legs'], sorenessImpact: 'mild' }),
    'tired',
  );
  assert.equal(
    deriveBodyMood({ recoveryState: 'unknown', sorenessRegions: ['calf'], sorenessImpact: 'unknown' }),
    'tired',
  );

  // Care cases (take precedence over tired)
  assert.equal(deriveBodyMood({ healthStatus: 'restricted', recoveryState: 'normal' }), 'care');
  assert.equal(deriveBodyMood({ healthStatus: 'unrestricted', recoveryState: 'recover' }), 'care');
  assert.equal(
    deriveBodyMood({
      healthStatus: 'unrestricted',
      recoveryState: 'reduce',
      sorenessRegions: ['legs'],
      sorenessImpact: 'limited',
    }),
    'care',
  );
  // Limited sorenessImpact alone without any sorenessRegions should NOT force care
  assert.equal(
    deriveBodyMood({
      healthStatus: 'unrestricted',
      recoveryState: 'normal',
      sorenessRegions: [],
      sorenessImpact: 'limited',
    }),
    'normal',
  );
});

test('applyBodyMood updates recovery/health/soreness immutably across all 3 moods', () => {
  const original = {
    trainingDays: [1, 3, 5],
    stiffnessRegions: ['hip'],
    sorenessRegions: ['legs'],
    sorenessImpact: 'mild',
    recoveryState: 'reduce',
    healthStatus: 'unrestricted',
  };

  const normal = applyBodyMood(original, 'normal');
  assert.deepEqual(normal, {
    trainingDays: [1, 3, 5],
    stiffnessRegions: ['hip'],
    recoveryState: 'normal',
    healthStatus: 'unrestricted',
    sorenessRegions: [],
    sorenessImpact: 'unknown',
  });
  assert.equal(deriveBodyMood(normal), 'normal');
  // Immutability check
  assert.deepEqual(original.sorenessRegions, ['legs']);

  const tiredWithSoreness = applyBodyMood(original, 'tired');
  assert.equal(tiredWithSoreness.recoveryState, 'reduce');
  assert.equal(tiredWithSoreness.healthStatus, 'unrestricted');
  assert.equal(tiredWithSoreness.sorenessImpact, 'mild');
  assert.deepEqual(tiredWithSoreness.sorenessRegions, ['legs']);
  assert.equal(deriveBodyMood(tiredWithSoreness), 'tired');

  const tiredNoSoreness = applyBodyMood({ sorenessRegions: [] }, 'tired');
  assert.equal(tiredNoSoreness.recoveryState, 'reduce');
  assert.equal(tiredNoSoreness.healthStatus, 'unrestricted');
  assert.equal(tiredNoSoreness.sorenessImpact, 'unknown');
  assert.equal(deriveBodyMood(tiredNoSoreness), 'tired');

  const careWithSoreness = applyBodyMood(original, 'care');
  assert.equal(careWithSoreness.recoveryState, 'recover');
  assert.equal(careWithSoreness.healthStatus, 'restricted');
  assert.equal(careWithSoreness.sorenessImpact, 'limited');
  assert.equal(deriveBodyMood(careWithSoreness), 'care');

  const careNoSoreness = applyBodyMood({ sorenessRegions: [] }, 'care');
  assert.equal(careNoSoreness.recoveryState, 'recover');
  assert.equal(careNoSoreness.healthStatus, 'restricted');
  assert.equal(careNoSoreness.sorenessImpact, 'unknown');
  assert.equal(deriveBodyMood(careNoSoreness), 'care');
});

test('presetRangeDates clamps past/invalid starts to today and returns exact inclusive 1..28 day spans', () => {
  const today = '2026-12-02';

  // Exact 7 / 14 / 28 spans from today
  assert.deepEqual(presetRangeDates(today, 7, today), { from: '2026-12-02', to: '2026-12-08' });
  assert.deepEqual(presetRangeDates(today, 14, today), { from: '2026-12-02', to: '2026-12-15' });
  assert.deepEqual(presetRangeDates(today, 28, today), { from: '2026-12-02', to: '2026-12-29' });

  // Keeps valid future start and spans across year boundary
  assert.deepEqual(presetRangeDates('2026-12-20', 14, today), { from: '2026-12-20', to: '2027-01-02' });

  // Clamps past or invalid start date to today
  assert.deepEqual(presetRangeDates('2026-11-15', 7, today), { from: '2026-12-02', to: '2026-12-08' });
  assert.deepEqual(presetRangeDates('invalid', 7, today), { from: '2026-12-02', to: '2026-12-08' });
  assert.deepEqual(presetRangeDates('', 7, today), { from: '2026-12-02', to: '2026-12-08' });

  // Clamps days to 1..28 inclusive
  assert.deepEqual(presetRangeDates(today, 1, today), { from: '2026-12-02', to: '2026-12-02' });
  assert.deepEqual(presetRangeDates(today, 0, today), { from: '2026-12-02', to: '2026-12-02' });
  assert.deepEqual(presetRangeDates(today, 45, today), { from: '2026-12-02', to: '2026-12-29' });
});

test('summarizeAdvancedSettings produces concise zh and en chips for AI and template modes', () => {
  const aiZh = summarizeAdvancedSettings({
    context: {
      weeklyExerciseIds: ['bf_C17', 'bf_B01'],
      competitionDate: '2026-12-20',
      equipment: ['dumbbell', 'band', 'foam_roller'],
    },
    plannerMode: 'ai',
    dailyRequiredWarmup: true,
    dailyRequiredIds: ['bf_G01'],
    lang: 'zh',
  });
  assert.deepEqual(aiZh, [
    '八段暖身鎖定',
    '必排 1 項',
    '指定動作 2 項',
    '比賽 2026-12-20',
    '器材 3 項',
  ]);

  const aiCustomEn = summarizeAdvancedSettings({
    context: {
      weeklyExerciseIds: ['bf_C17'],
      competitionDate: '2026-12-20',
      equipment: [],
    },
    plannerMode: 'ai',
    dailyRequiredWarmup: false,
    dailyRequiredIds: ['bf_G01', 'bf_G02'],
    lang: 'en',
  });
  assert.deepEqual(aiCustomEn, [
    'AI custom warm-up',
    '2 must-have',
    '1 pinned',
    'Event 2026-12-20',
    'Bodyweight only',
  ]);

  const templateZh = summarizeAdvancedSettings({
    context: {
      weeklyExerciseIds: [],
      competitionDate: '',
      equipment: ['dumbbell', 'band'],
    },
    plannerMode: 'template',
    dailyRequiredWarmup: true,
    dailyRequiredIds: ['bf_G01'],
    lang: 'zh',
  });
  assert.deepEqual(templateZh, ['器材 2 項']);

  const templateEn = summarizeAdvancedSettings({
    context: {
      weeklyExerciseIds: ['bf_B01'],
      competitionDate: 'not-a-date',
      equipment: ['dumbbell'],
    },
    plannerMode: 'template',
    dailyRequiredWarmup: true,
    dailyRequiredIds: [],
    lang: 'en',
  });
  assert.deepEqual(templateEn, ['1 pinned', '1 equipment']);
});
