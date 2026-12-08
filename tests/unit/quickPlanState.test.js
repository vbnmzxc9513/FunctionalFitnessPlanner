import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CARE_REGIONS,
  MAX_CARE_REGIONS,
  applyBodyMood,
  deriveBodyMood,
  deriveCareRegions,
  presetRangeDates,
  summarizeAdvancedSettings,
  summarizeFixedSchedule,
  toggleCareRegion,
} from '../../src/domain/quickPlanState.js';
import { DEFAULT_PLANNING_CONTEXT } from '../../src/domain/planning.js';
import { catalogExercises } from '../../src/domain/exerciseCatalog.js';
import { generateTemplatePlan, manualPlanningExercises } from '../../src/domain/templatePlanner.js';
import {
  SORENESS_REGIONS,
  STIFFNESS_REGIONS,
  createWeeklyIntent,
  normalizeWeeklyIntent,
} from '../../src/domain/trainingPreferences.js';
import { mobilityAreas } from '../../src/domain/mobility.js';

const exercises = catalogExercises();
const planOptions = { currentDate: '2026-10-14', currentWeek: '2026-W43' };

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

test('applyBodyMood updates recovery/health/soreness/stiffness immutably without flipping healthStatus to restricted', () => {
  const original = {
    trainingDays: [1, 3, 5],
    stiffnessRegions: ['hip'],
    sorenessRegions: ['legs'],
    sorenessImpact: 'mild',
    recoveryState: 'reduce',
    healthStatus: 'unrestricted',
  };

  // Normal clears both sorenessRegions and stiffnessRegions
  const normal = applyBodyMood(original, 'normal');
  assert.deepEqual(normal, {
    trainingDays: [1, 3, 5],
    stiffnessRegions: [],
    recoveryState: 'normal',
    healthStatus: 'unrestricted',
    sorenessRegions: [],
    sorenessImpact: 'unknown',
  });
  assert.equal(deriveBodyMood(normal), 'normal');
  // Immutability check
  assert.deepEqual(original.sorenessRegions, ['legs']);
  assert.deepEqual(original.stiffnessRegions, ['hip']);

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

  // Care keeps unrestricted healthStatus when user did NOT explicitly restrict in Library
  const careWithSoreness = applyBodyMood(original, 'care');
  assert.equal(careWithSoreness.recoveryState, 'recover');
  assert.equal(careWithSoreness.healthStatus, 'unrestricted');
  assert.equal(careWithSoreness.sorenessImpact, 'limited');
  assert.equal(deriveBodyMood(careWithSoreness), 'care');

  const careNoSoreness = applyBodyMood({ sorenessRegions: [] }, 'care');
  assert.equal(careNoSoreness.recoveryState, 'recover');
  assert.equal(careNoSoreness.healthStatus, 'unrestricted');
  assert.equal(careNoSoreness.sorenessImpact, 'unknown');
  assert.equal(deriveBodyMood(careNoSoreness), 'care');

  // Care preserves explicit Library healthStatus: 'restricted'
  const libraryRestricted = { ...DEFAULT_PLANNING_CONTEXT, healthStatus: 'restricted', healthNotes: '' };
  const careFromLibraryRestricted = applyBodyMood(libraryRestricted, 'care');
  assert.equal(careFromLibraryRestricted.healthStatus, 'restricted');
  assert.equal(careFromLibraryRestricted.recoveryState, 'recover');
  assert.equal(deriveBodyMood(careFromLibraryRestricted), 'care');

  // Normal / tired clear stale healthStatus: 'restricted' when no clinical healthNotes exist
  const healedNormal = applyBodyMood(libraryRestricted, 'normal');
  assert.equal(healedNormal.healthStatus, 'unrestricted');
  assert.equal(deriveBodyMood(healedNormal), 'normal');

  const healedTired = applyBodyMood(libraryRestricted, 'tired');
  assert.equal(healedTired.healthStatus, 'unrestricted');
  assert.equal(deriveBodyMood(healedTired), 'tired');

  // Explicit clinical healthNotes preserve restricted medical status across moods
  const clinicalNotesCtx = { ...DEFAULT_PLANNING_CONTEXT, healthStatus: 'restricted', healthNotes: 'shoulder shockwave' };
  assert.equal(applyBodyMood(clinicalNotesCtx, 'normal').healthStatus, 'restricted');
  assert.equal(applyBodyMood(clinicalNotesCtx, 'tired').healthStatus, 'restricted');
  assert.equal(applyBodyMood(clinicalNotesCtx, 'care').healthStatus, 'restricted');
});

test('care body mood produces safe recovery sessions in generateTemplatePlan and keeps manualPlanningExercises non-empty', () => {
  const careContext = applyBodyMood(DEFAULT_PLANNING_CONTEXT, 'care');
  assert.equal(careContext.healthStatus, 'unrestricted');
  assert.equal(careContext.recoveryState, 'recover');

  const plan = generateTemplatePlan(exercises, careContext, 30, 'zh', planOptions);
  assert.equal(plan.schedule.length, 5);
  assert.ok(plan.schedule.every(day => day.sessionType === 'recovery'), 'all training days should be safe recovery sessions');
  assert.ok(plan.schedule.every(day => day.routine.length > 0), 'recovery sessions must not be wiped to empty all-rest');
  assert.ok(
    plan.schedule.every(day => !day.prescriptions.some(dose => dose.phase === 'strength')),
    'care mode must not schedule heavy strength lifts',
  );

  const manual = manualPlanningExercises(exercises, careContext);
  assert.ok(Object.keys(manual).length > 10, 'manualPlanningExercises must remain non-empty in care mode');
  assert.ok(manual.bf_B10, 'dumbbell exercises remain selectable when user only chose care mood');

  // Care mode + unified care regions avoids sore regions while still producing safe recovery sessions
  const careWithRegions = toggleCareRegion(toggleCareRegion(careContext, 'posterior', 'care'), 'ankle', 'care');
  assert.deepEqual(careWithRegions.sorenessRegions, ['posterior', 'calf']);
  assert.equal(careWithRegions.sorenessImpact, 'limited');
  const careRegionsPlan = generateTemplatePlan(exercises, careWithRegions, 30, 'zh', planOptions);
  assert.ok(careRegionsPlan.schedule.every(day => day.sessionType === 'recovery' && day.routine.length > 0));
  for (const day of careRegionsPlan.schedule) {
    for (const id of day.routine) {
      assert.ok(
        !mobilityAreas(id).some(area => ['hip_rotation', 'hamstrings', 'ankle'].includes(area)),
        `sore posterior/calf regions should be avoided in recovery (${id})`,
      );
    }
  }
  assert.ok(Object.keys(manualPlanningExercises(exercises, careWithRegions)).length > 10);

  // Explicit Library healthStatus: 'restricted' remains conservatively guarded
  const libraryRestrictedCare = applyBodyMood(
    { ...DEFAULT_PLANNING_CONTEXT, healthStatus: 'restricted' },
    'care',
  );
  assert.deepEqual(manualPlanningExercises(exercises, libraryRestrictedCare), {});
  const restrictedPlan = generateTemplatePlan(exercises, libraryRestrictedCare, 30, 'zh', planOptions);
  assert.ok(restrictedPlan.schedule.every(day => day.sessionType === 'rest' && day.routine.length === 0));
});

test('stale healthStatus restricted recovers cleanly via normal pacing or 1-click clear banner update', () => {
  // Stale restricted state with empty or clean healthNotes (e.g. legacy localStorage)
  for (const cleanNotes of ['', '無', 'none']) {
    const staleCtx = {
      ...DEFAULT_PLANNING_CONTEXT,
      healthStatus: 'restricted',
      healthNotes: cleanNotes,
      recoveryState: 'recover',
    };
    assert.equal(deriveBodyMood(staleCtx), 'care');

    const clearedViaNormal = applyBodyMood(staleCtx, 'normal');
    assert.equal(clearedViaNormal.healthStatus, 'unrestricted');
    assert.equal(clearedViaNormal.recoveryState, 'normal');
    assert.equal(deriveBodyMood(clearedViaNormal), 'normal');
    assert.ok(Object.keys(manualPlanningExercises(exercises, clearedViaNormal)).length > 10);
  }

  // 1-click banner clear (`{ healthStatus: 'unrestricted', healthNotes: '' }`) clears even clinical notes
  const clinicalRestricted = {
    ...DEFAULT_PLANNING_CONTEXT,
    healthStatus: 'restricted',
    healthNotes: 'right shoulder impingement',
    recoveryState: 'normal',
  };
  assert.equal(deriveBodyMood(clinicalRestricted), 'care');
  assert.equal(applyBodyMood(clinicalRestricted, 'normal').healthStatus, 'restricted');
  const restrictedEligibleCount = Object.keys(manualPlanningExercises(exercises, clinicalRestricted)).length;
  assert.ok(restrictedEligibleCount <= 1, `expected heavily restricted pool, got ${restrictedEligibleCount}`);

  const clearedByBanner = {
    ...clinicalRestricted,
    healthStatus: 'unrestricted',
    healthNotes: '',
  };
  assert.equal(deriveBodyMood(clearedByBanner), 'normal');
  assert.ok(Object.keys(manualPlanningExercises(exercises, clearedByBanner)).length > 10);
  const restoredPlan = generateTemplatePlan(exercises, clearedByBanner, 30, 'zh', planOptions);
  assert.ok(restoredPlan.schedule.some(day => day.routine.length > 0), 'clearing restriction restores active sessions');
});

test('unified CARE_REGIONS, deriveCareRegions, and toggleCareRegion map cleanly onto stiffness/soreness within Firestore limits', () => {
  assert.equal(MAX_CARE_REGIONS, 2);
  // Every stiffness & soreness domain tag is covered by CARE_REGIONS
  for (const tag of STIFFNESS_REGIONS) {
    assert.ok(CARE_REGIONS.some(item => item.stiffness === tag), `missing stiffness tag ${tag}`);
  }
  for (const tag of SORENESS_REGIONS) {
    assert.ok(CARE_REGIONS.some(item => item.soreness === tag), `missing soreness tag ${tag}`);
  }

  assert.deepEqual(deriveCareRegions(null), []);
  assert.deepEqual(deriveCareRegions({}), []);
  assert.deepEqual(deriveCareRegions({ stiffnessRegions: ['shoulder'], sorenessRegions: ['calf'] }), ['shoulder', 'ankle']);
  assert.deepEqual(deriveCareRegions({ stiffnessRegions: ['hip'], sorenessRegions: ['legs'] }), ['hip']);

  // Tired mode: stiffness-backed regions write stiffnessRegions; soreness-only 'posterior' writes mild soreness
  const base = applyBodyMood(DEFAULT_PLANNING_CONTEXT, 'tired');
  const step1 = toggleCareRegion(base, 'hip', 'tired');
  assert.deepEqual(step1.stiffnessRegions, ['hip']);
  assert.deepEqual(step1.sorenessRegions, []);
  assert.deepEqual(deriveCareRegions(step1), ['hip']);
  // Immutability check
  assert.deepEqual(base.stiffnessRegions, []);

  const step2 = toggleCareRegion(step1, 'posterior', 'tired');
  assert.deepEqual(step2.stiffnessRegions, ['hip']);
  assert.deepEqual(step2.sorenessRegions, ['posterior']);
  assert.equal(step2.sorenessImpact, 'mild');
  assert.deepEqual(deriveCareRegions(step2), ['hip', 'posterior']);

  // Enforces max 2 care regions
  const blocked3rd = toggleCareRegion(step2, 'ankle', 'tired');
  assert.equal(blocked3rd, step2);
  assert.deepEqual(deriveCareRegions(blocked3rd), ['hip', 'posterior']);

  // Toggling OFF clears the region cleanly and resets sorenessImpact when empty
  const step3 = toggleCareRegion(step2, 'posterior', 'tired');
  assert.deepEqual(step3.stiffnessRegions, ['hip']);
  assert.deepEqual(step3.sorenessRegions, []);
  assert.equal(step3.sorenessImpact, 'unknown');
  assert.deepEqual(deriveCareRegions(step3), ['hip']);

  // Care mode writes sorenessRegions + limited impact
  const careBase = applyBodyMood(DEFAULT_PLANNING_CONTEXT, 'care');
  const care1 = toggleCareRegion(careBase, 'shoulder', 'care');
  assert.deepEqual(care1.sorenessRegions, ['upper']);
  assert.equal(care1.sorenessImpact, 'limited');
  assert.deepEqual(deriveCareRegions(care1), ['shoulder']);

  const care2 = toggleCareRegion(care1, 'thoracic', 'care');
  assert.deepEqual(care2.sorenessRegions, ['upper', 'core']);
  assert.equal(care2.sorenessImpact, 'limited');
  assert.deepEqual(deriveCareRegions(care2), ['shoulder', 'thoracic']);

  // Raw soreness/stiffness tags are also accepted cleanly
  const careRemovedViaRawTag = toggleCareRegion(care2, 'upper', 'care');
  assert.deepEqual(careRemovedViaRawTag.sorenessRegions, ['core']);
  assert.equal(careRemovedViaRawTag.sorenessImpact, 'limited');
  assert.deepEqual(deriveCareRegions(careRemovedViaRawTag), ['thoracic']);

  const rawSorenessInTired = toggleCareRegion(base, 'legs', 'tired');
  assert.deepEqual(rawSorenessInTired.sorenessRegions, ['legs']);
  assert.equal(rawSorenessInTired.sorenessImpact, 'mild');
  assert.deepEqual(deriveCareRegions(rawSorenessInTired), ['hip']);

  // Unknown region is a safe no-op
  assert.equal(toggleCareRegion(care1, 'invalid_part', 'care'), care1);

  // Resulting contexts produce 100% Firestore-valid weeklyIntent
  for (const ctx of [step1, step2, care1, care2]) {
    const intent = createWeeklyIntent(ctx, 'balanced', 30);
    assert.ok(normalizeWeeklyIntent(intent) !== null);
    assert.ok(intent.stiffnessRegions.length <= 2);
  }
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

test('summarizeFixedSchedule produces concise zh and en chips for Plan B collapsible schedule strip', () => {
  const aiZh = summarizeFixedSchedule({
    context: {
      trainingDays: [1, 2, 3, 4, 5],
      badmintonDays: [2, 5],
      weeklyExerciseIds: ['bf_C17', 'bf_B01'],
      competitionDate: '2026-12-20',
      equipment: ['dumbbell', 'band', 'foam_roller'],
    },
    time: 30,
    plannerMode: 'ai',
    dailyRequiredWarmup: true,
    dailyRequiredIds: ['bf_G01'],
    lang: 'zh',
  });
  assert.deepEqual(aiZh, [
    '訓練 週一–五',
    '每次 30 分',
    '球日 週二、五',
    '八段暖身鎖定',
    '必排 1 項',
    '指定動作 2 項',
    '比賽 2026-12-20',
    '器材 3 項',
  ]);

  const aiEn = summarizeFixedSchedule({
    context: {
      trainingDays: [1, 3, 5],
      badmintonDays: [6, 7],
      weeklyExerciseIds: ['bf_C17'],
      competitionDate: '2026-12-20',
      equipment: [],
      dailyRequiredWarmup: false,
      dailyRequiredExerciseIds: ['bf_D01', 'bf_D02'],
    },
    time: '45',
    plannerMode: 'ai',
    lang: 'en',
  });
  assert.deepEqual(aiEn, [
    'Train Mon/Wed/Fri',
    '45 min/session',
    'Court Sat/Sun',
    'AI custom warm-up',
    '2 must-have',
    '1 pinned',
    'Event 2026-12-20',
    'Bodyweight only',
  ]);

  const templateEmptyDaysZh = summarizeFixedSchedule({
    context: {
      trainingDays: [],
      badmintonDays: [],
      equipment: ['dumbbell'],
    },
    time: '',
    plannerMode: 'template',
    lang: 'zh',
  });
  assert.deepEqual(templateEmptyDaysZh, ['未選訓練日', '器材 1 項']);

  const dailyEn = summarizeFixedSchedule({
    context: {
      trainingDays: [1, 2, 3, 4, 5, 6, 7],
      badmintonDays: [2, 3, 4],
      equipment: [],
    },
    plannerMode: 'template',
    lang: 'en',
  });
  assert.deepEqual(dailyEn, ['Train daily', 'Court Tue–Thu', 'Bodyweight only']);

  // Safe default with no arguments
  assert.deepEqual(summarizeFixedSchedule(), ['訓練 週一–五', '純徒手']);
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
