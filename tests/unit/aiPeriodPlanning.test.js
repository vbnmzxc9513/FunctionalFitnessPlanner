import test from 'node:test';
import assert from 'node:assert/strict';
import { catalogExercises } from '../../src/domain/exerciseCatalog.js';
import { DEFAULT_PLANNING_CONTEXT } from '../../src/domain/planning.js';
import { DAILY_WARMUP_IDS, isDailyWarmupComplete } from '../../src/domain/quickWorkouts.js';
import {
  MAX_CONCLUSION_CHARS,
  buildAIPeriodChunkPrompt,
  formatCoachReportMarkdown,
  generateAIPeriodPlan,
  mergeAndValidateAIPeriodChunk,
  parseCoachReportMarkdown,
  resolveChunkDayPolicies,
  splitPeriodIntoChunks,
} from '../../src/domain/aiPeriodPlanning.js';
import { enumeratePeriodDates } from '../../src/domain/periodPlanning.js';

const exercises = catalogExercises('zh');

function mockChunkResponse(prompt, includeReport) {
  const match = prompt.match(/editableDates 輸出 days 陣列（每天恰一筆，日期必須完全一致，不可包含受保護日期）：\n(\[.*\])/);
  assert.ok(match, 'Prompt should contain editableDates JSON');
  const editableDates = JSON.parse(match[1]);

  const days = editableDates.map((policy, index) => {
    if (policy.warmupMode === 'none' || policy.suggestedSessionType === 'rest') {
      return {
        date: policy.date,
        name: `休息日 ${policy.day}`,
        theme: '主動休息',
        concept: '保留身體恢復空間',
        coachAdvice: '睡眠與補水優先。',
        sessionType: 'rest',
        warmupNote: '今日為休息日，不需額外暖身。',
        cooldownNote: '今日為休息日，專注放鬆。',
        routine: [],
        prescriptions: [],
      };
    }
    if (policy.isCourtDay || policy.suggestedSessionType === 'recovery' || index % 2 === 1) {
      return {
        date: policy.date,
        name: `球日恢復 ${policy.day}`,
        theme: '球日關節維護與動態恢復',
        concept: '球日保持關節活動度不累積疲勞。',
        coachAdvice: '八段動態拉伸輕鬆完成即可。',
        sessionType: 'recovery',
        warmupNote: '以標準八段動態暖身柔和活動全身關節。',
        cooldownNote: '今日已含動態伸展，可選擇性補緩慢呼吸。',
        routine: [],
        prescriptions: [],
      };
    }
    return {
      date: policy.date,
      name: `肌力訓練 ${policy.day}`,
      theme: '羽球下肢煞車與核心穩定',
      concept: '建立弓步急停與軀幹抗旋轉控制。',
      coachAdvice: '主項保留 2 次餘力，隔天觀察腿部感受。',
      sessionType: 'training',
      warmupNote: '先完成八段動態暖身，再進入下肢準備組。',
      cooldownNote: '最後以胸椎與核心控制收尾。',
      routine: ['bf_B01', 'dead_bug'],
      prescriptions: [
        {
          id: 'bf_B01',
          sets: 2,
          value: '8',
          unit: 'reps',
          restSeconds: 60,
          perSide: true,
          phase: 'strength',
          preparation: {
            sets: 1,
            value: '5',
            unit: 'reps',
            restSeconds: 30,
            perSide: true,
            instruction: '徒手小幅度分腿下蹲感受重心穩定。',
          },
        },
        {
          id: 'dead_bug',
          sets: 2,
          value: '8',
          unit: 'reps',
          restSeconds: 45,
          perSide: true,
          phase: 'accessory',
        },
      ],
    };
  });

  return {
    days,
    ...(includeReport ? {
      report: {
        reviewAndPraise: '近 28 天你穩紮穩打完成了 4 堂紀錄，這份持續累積非常值得肯定！',
        reminders: ['週二與週五有羽球局，這兩天以八段動態恢復為主，避免下肢過度堆疊疲勞。', '胸椎與髖旋轉將透過每日暖身持續維持。'],
        planOverview: '這兩週以羽球下肢分腿煞車與核心抗旋為主軸，並透過跨週安排兼顧恢復節奏。',
        checkpoints: '期中觀察隔天腿部與肩部狀態，若連續兩次動作穩定可於下階段微調。',
      },
    } : {}),
  };
}

test('splitPeriodIntoChunks splits 14 days cleanly into ISO-week chunks of at most 7 days', () => {
  const dates = Array.from({ length: 14 }, (_, i) => (i < 8
    ? `2026-11-${String(23 + i).padStart(2, '0')}`
    : `2026-12-${String(i - 7).padStart(2, '0')}`));
  const chunks = splitPeriodIntoChunks(dates);
  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].dates.length, 7);
  assert.equal(chunks[1].dates.length, 7);
});

test('generateAIPeriodPlan runs 14-day multi-chunk AI plan, locks 8-item warm-up, preserves protected dates, and formats report <= 3800 chars', async () => {
  const context = {
    ...DEFAULT_PLANNING_CONTEXT,
    trainingDays: [1, 2, 3, 4, 5],
    badmintonDays: [2, 5],
    equipment: ['dumbbell', 'band'],
  };
  const protectedSession = {
    date: '2026-11-23',
    week: '2026-W48',
    day: 1,
    name: '已完成的週一',
    theme: '保留既有紀錄',
    concept: '不可覆寫',
    coachAdvice: '已保留',
    sessionType: 'training',
    warmupNote: '保留',
    cooldownNote: '保留',
    routine: ['bf_A02'],
    prescriptions: [{ id: 'bf_A02', sets: 1, value: '6', unit: 'reps', restSeconds: 0, perSide: true, phase: 'warmup' }],
  };

  let calls = 0;
  const progressEvents = [];
  const result = await generateAIPeriodPlan({
    exercises,
    profile: { context, focus: 'balanced', time: '35' },
    range: { from: '2026-11-23', to: '2026-12-06' },
    today: '2026-11-23',
    existingSessions: { '2026-11-23': protectedSession },
    protectedDates: ['2026-11-23'],
    lang: 'zh',
    onProgress: event => progressEvents.push(event),
    callChunk: async ({ prompt, includeReport }) => {
      calls += 1;
      assert.ok(Buffer.byteLength(prompt, 'utf8') <= 56000, 'Prompt must stay within 56KB budget');
      return mockChunkResponse(prompt, includeReport);
    },
  });

  assert.equal(calls, 2);
  assert.equal(progressEvents.length, 2);
  assert.equal(result.sessions.length, 14);
  assert.equal(result.source, 'ai');

  // Protected date preserved verbatim
  const day1 = result.sessions.find(day => day.date === '2026-11-23');
  assert.deepEqual(day1.routine, ['bf_A02']);
  assert.equal(day1.theme, '保留既有紀錄');

  // Every non-protected active day has the exact 8-item dynamic warm-up locked at the front
  for (const session of result.sessions) {
    if (session.date === '2026-11-23' || session.sessionType === 'rest') continue;
    assert.equal(isDailyWarmupComplete(session), true, `${session.date} should have complete 8-item warm-up`);
    assert.deepEqual(session.routine.slice(0, 8), [...DAILY_WARMUP_IDS]);
  }

  // Structured report round-trips through Markdown conclusion under Firestore 4000-char bound
  assert.ok(result.coachReport?.reviewAndPraise);
  assert.ok(result.conclusion.length <= MAX_CONCLUSION_CHARS);
  const parsed = parseCoachReportMarkdown(result.conclusion);
  assert.equal(parsed.reviewAndPraise, result.coachReport.reviewAndPraise);
  assert.deepEqual(parsed.reminders, result.coachReport.reminders);
  assert.equal(parsed.planOverview, result.coachReport.planOverview);
  assert.equal(parsed.checkpoints, result.coachReport.checkpoints);
});

test('generateAIPeriodPlan retries once with correction hint when AI omits preparation on first strength move', async () => {
  const context = { ...DEFAULT_PLANNING_CONTEXT, trainingDays: [1], badmintonDays: [] };
  let attempts = 0;

  const result = await generateAIPeriodPlan({
    exercises,
    profile: { context, focus: 'strength', time: '35' },
    range: { from: '2026-11-23', to: '2026-11-23' },
    today: '2026-11-23',
    lang: 'zh',
    callChunk: async ({ prompt, includeReport }) => {
      attempts += 1;
      const base = mockChunkResponse(prompt, includeReport);
      if (attempts === 1) {
        // First attempt omits preparation — must trigger validation retry
        delete base.days[0].prescriptions[0].preparation;
      } else {
        assert.match(prompt, /AI_PREPARATION_MISSING/);
      }
      return base;
    },
  });

  assert.equal(attempts, 2);
  assert.equal(result.sessions.length, 1);
  assert.ok(result.sessions[0].prescriptions.find(dose => dose.id === 'bf_B01')?.preparation);
});

test('formatCoachReportMarkdown truncates gracefully to MAX_CONCLUSION_CHARS', () => {
  const huge = formatCoachReportMarkdown({
    reviewAndPraise: '讚'.repeat(2000),
    reminders: ['提醒'.repeat(500), '提醒二'.repeat(500)],
    planOverview: '計畫'.repeat(2000),
    checkpoints: '檢核'.repeat(1000),
  }, 'zh');
  assert.ok(huge.length <= MAX_CONCLUSION_CHARS);
});

test('buildAIPeriodChunkPrompt enforces 56KB budget even with many custom exercises', () => {
  const bloated = { ...exercises };
  for (let i = 0; i < 300; i += 1) {
    bloated[`custom_item_${i}`] = {
      name: `自訂測試動作 ${i} ${'說明'.repeat(20)}`,
      type: 'lower',
      category: 'lower',
      tip: '穩定控制核心與下肢對齊。'.repeat(5),
      active: true,
    };
  }
  const prompt = buildAIPeriodChunkPrompt({
    chunkDates: ['2026-11-23'],
    policies: [{ date: '2026-11-23', day: 1, week: '2026-W48', protected: false, isTrainingDay: true, isCourtDay: false, warmupMode: 'daily_warmup', warmupMinutes: 10, remainingMinutes: 20, remainingSlots: 16 }],
    exercises: bloated,
    profile: { context: DEFAULT_PLANNING_CONTEXT, focus: 'balanced', time: '30' },
    time: 30,
    includeReport: true,
  });
  assert.ok(Buffer.byteLength(prompt, 'utf8') <= 56000);
});

test('generateAIPeriodPlan reconciles persistent LLM slips (overshoot, missing prep, unit text, ineligible ID, wrong phase, jump volume) while keeping all safety invariants', async () => {
  const { estimateSessionMinutes } = await import('../../src/domain/sessions.js');
  const { planningExercises } = await import('../../src/domain/planning.js');
  // Bodyweight-only context with tight 20-minute budget
  const context = {
    ...DEFAULT_PLANNING_CONTEXT,
    trainingDays: [1],
    badmintonDays: [],
    equipment: [],
  };
  const eligible = planningExercises(exercises, context);
  let attempts = 0;

  // Simulate an LLM that keeps making realistic slips on BOTH attempts
  const result = await generateAIPeriodPlan({
    exercises,
    profile: { context, focus: 'strength', time: '20' },
    range: { from: '2026-11-23', to: '2026-11-23' },
    today: '2026-11-23',
    lang: 'zh',
    callChunk: async ({ includeReport }) => {
      attempts += 1;
      return {
        days: [{
          date: '2026-11-23',
          name: '下肢訓練',
          theme: '煞車與爆發',
          concept: '建立下肢穩定與彈性',
          coachAdvice: '保留餘力，動作穩定優先。',
          sessionType: 'training',
          warmupNote: '先做八段動態暖身。',
          cooldownNote: '緩和呼吸收尾。',
          routine: [
            'bf_B01',            // valid bodyweight lower
            'nonexistent_id',    // hallucinated ID -> must be stripped
            'bf_C04',            // requires dumbbell/equipment -> ineligible -> must be stripped
            'bf_E01',            // jump exercise mislabeled as strength & > 24 contacts
            'dead_bug',          // valid core
            'plank',             // extra exercise causing overshoot on 20-min day
          ],
          prescriptions: [
            // Missing preparation & unit text inside value + excessive sets/rest
            { id: 'bf_B01', sets: 5, value: '10 次', unit: 'reps', restSeconds: 120, perSide: true, phase: 'strength' },
            { id: 'nonexistent_id', sets: 3, value: '10', unit: 'reps', restSeconds: 60, perSide: false, phase: 'strength' },
            { id: 'bf_C04', sets: 3, value: '10', unit: 'reps', restSeconds: 60, perSide: false, phase: 'strength' },
            { id: 'bf_E01', sets: 4, value: '10', unit: 'reps', restSeconds: 90, perSide: false, phase: 'strength' },
            { id: 'dead_bug', sets: 4, value: '12', unit: 'reps', restSeconds: 60, perSide: true, phase: 'accessory' },
            { id: 'plank', sets: 4, value: '45', unit: 'seconds', restSeconds: 60, perSide: false, phase: 'accessory' },
          ],
        }],
        ...(includeReport ? {
          report: {
            reviewAndPraise: '今天開始建立新的體能基準，一步一步累積最重要！',
            reminders: ['控制每日 20 分鐘上限，品質勝過組數。'],
            planOverview: '本週以穩定下肢煞車與核心控制為主軸。',
            checkpoints: '觀察翌日腿部疲勞狀態作為下週參考。',
          },
        } : {}),
      };
    },
  });

  assert.equal(attempts, 2, 'Should attempt strict retry once before deterministic reconciliation');
  assert.equal(result.sessions.length, 1);
  const day = result.sessions[0];
  assert.equal(isDailyWarmupComplete(day), true, 'Locked 8-item dynamic warm-up must remain intact');
  assert.deepEqual(day.routine.slice(0, 8), [...DAILY_WARMUP_IDS]);
  assert.ok(!day.routine.includes('nonexistent_id'), 'Unknown IDs must be stripped');
  assert.ok(!day.routine.includes('bf_C04'), 'Ineligible equipment IDs must be stripped');
  assert.ok(estimateSessionMinutes(day, eligible) <= 20, `Reconciled session must fit <= 20m (got ${estimateSessionMinutes(day, eligible)}m)`);
  const firstStrength = day.prescriptions.find(d => d.phase === 'strength');
  if (firstStrength) {
    assert.ok(firstStrength.preparation, 'First strength move must have a valid preparation set');
  }
  const jumpDose = day.prescriptions.find(d => d.id === 'bf_E01');
  if (jumpDose) {
    assert.equal(jumpDose.phase, 'skill', 'Power/jump move must be normalized to skill phase');
  }
});

test('generateAIPeriodPlan retries transient JSON truncation once and fails fast on auth/quota errors', async () => {
  const context = { ...DEFAULT_PLANNING_CONTEXT, trainingDays: [1], badmintonDays: [] };
  let calls = 0;
  const recovered = await generateAIPeriodPlan({
    exercises,
    profile: { context, focus: 'balanced', time: '35' },
    range: { from: '2026-11-23', to: '2026-11-23' },
    today: '2026-11-23',
    lang: 'zh',
    callChunk: async ({ prompt, includeReport }) => {
      calls += 1;
      if (calls === 1) throw new Error('AI_INCOMPLETE_RESULT');
      return mockChunkResponse(prompt, includeReport);
    },
  });
  assert.equal(calls, 2);
  assert.equal(recovered.sessions.length, 1);

  let authCalls = 0;
  await assert.rejects(
    () => generateAIPeriodPlan({
      exercises,
      profile: { context, focus: 'balanced', time: '35' },
      range: { from: '2026-11-23', to: '2026-11-23' },
      today: '2026-11-23',
      lang: 'zh',
      callChunk: async () => {
        authCalls += 1;
        throw new Error('API_KEY_INVALID');
      },
    }),
    { message: 'API_KEY_INVALID' },
  );
  assert.equal(authCalls, 1, 'Auth errors must fail immediately without retrying');
});

test('filterSupportedModels removes unstable/preview/non-text models and ranks gemini-2.5-flash first', async () => {
  const { filterSupportedModels } = await import('../../src/services/gemini.js');
  const options = filterSupportedModels([
    { name: 'models/gemini-3.0-pro-preview', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.0-flash-exp', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-flash-image', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-1.5-pro', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/embedding-001', supportedGenerationMethods: ['embedContent'] },
  ]);
  assert.deepEqual(options.map(m => m.id), ['gemini-2.5-flash', 'gemini-2.5-pro']);
});

test('daily must-have rules: supports disabling 8-item warm-up lock and enforcing extra dailyRequiredExerciseIds', async () => {
  const { estimateDailyRequiredMinutes } = await import('../../src/domain/aiPeriodPlanning.js');
  const { estimateSessionMinutes } = await import('../../src/domain/sessions.js');
  const { planningExercises } = await import('../../src/domain/planning.js');

  const warmupOnlyMin = estimateDailyRequiredMinutes(exercises, { ...DEFAULT_PLANNING_CONTEXT, dailyRequiredWarmup: true, dailyRequiredExerciseIds: [] });
  const warmupPlusMin = estimateDailyRequiredMinutes(exercises, { ...DEFAULT_PLANNING_CONTEXT, dailyRequiredWarmup: true, dailyRequiredExerciseIds: ['dead_bug'] });
  const noneMin = estimateDailyRequiredMinutes(exercises, { ...DEFAULT_PLANNING_CONTEXT, dailyRequiredWarmup: false, dailyRequiredExerciseIds: [] });
  assert.ok(warmupOnlyMin >= 5 && warmupOnlyMin <= 14, `Expected 8-item warm-up 5–14m, got ${warmupOnlyMin}`);
  assert.ok(warmupPlusMin > warmupOnlyMin, 'Adding a pinned daily exercise increases required minutes');
  assert.equal(noneMin, 0);

  // 1) dailyRequiredWarmup: false lets AI use a custom warm-up without forcing all 8 locked items
  const customWarmupContext = {
    ...DEFAULT_PLANNING_CONTEXT,
    trainingDays: [1],
    badmintonDays: [],
    dailyRequiredWarmup: false,
    dailyRequiredExerciseIds: ['dead_bug'],
  };
  let seenPrompts = [];
  const customResult = await generateAIPeriodPlan({
    exercises,
    profile: { context: customWarmupContext, focus: 'strength', time: '25' },
    range: { from: '2026-11-23', to: '2026-11-23' },
    today: '2026-11-23',
    lang: 'zh',
    callChunk: async ({ prompt, includeReport }) => {
      seenPrompts.push(prompt);
      // Intentionally omit 'dead_bug' on BOTH attempts to verify retry + deterministic injection
      return {
        days: [{
          date: '2026-11-23',
          name: '自訂暖身肌力日',
          theme: '下肢控制',
          concept: '快速暖身後進入下肢訓練',
          coachAdvice: '穩定呼吸。',
          sessionType: 'training',
          warmupNote: '自訂單項暖身。',
          cooldownNote: '緩和呼吸。',
          routine: ['bf_A02', 'bf_B01'],
          prescriptions: [
            { id: 'bf_A02', sets: 1, value: '6', unit: 'reps', restSeconds: 0, perSide: true, phase: 'warmup' },
            {
              id: 'bf_B01',
              sets: 2,
              value: '8',
              unit: 'reps',
              restSeconds: 45,
              perSide: true,
              phase: 'strength',
              preparation: { sets: 1, value: '5', unit: 'reps', restSeconds: 30, perSide: true, instruction: '輕量熱身組。' },
            },
          ],
        }],
        ...(includeReport ? {
          report: {
            reviewAndPraise: '持續累積就是進步的關鍵！',
            reminders: ['已依設定改採自訂暖身並固定加入每日必須動作。'],
            planOverview: '本日聚焦下肢控制與每日必須核心穩定。',
            checkpoints: '觀察翌日核心與下肢疲勞感受。',
          },
        } : {}),
      };
    },
  });

  assert.equal(seenPrompts.length, 2, 'Omitting dailyRequiredExerciseIds must trigger retry');
  assert.match(seenPrompts[0], /使用者設定的每日必須動作/);
  assert.match(seenPrompts[1], /AI_DAILY_REQUIRED_MISSING/);
  const day = customResult.sessions[0];
  assert.equal(isDailyWarmupComplete(day), false, 'When dailyRequiredWarmup is false, 8-item warm-up is not forced');
  assert.ok(day.routine.includes('dead_bug'), 'Reconciler must inject pinned dailyRequiredExerciseIds on training days');
  const eligible = planningExercises(exercises, customWarmupContext);
  assert.ok(estimateSessionMinutes(day, eligible) <= 25);
});

test('buildAIPeriodChunkPrompt serializes estMin, parts, and jumpContacts (>0), omits cue & equipmentOptions, includes A/B split & multi-week progression rules, and stays <= 56KB', () => {
  const fullContext = {
    ...DEFAULT_PLANNING_CONTEXT,
    trainingDays: [1, 2, 3, 4, 5],
    badmintonDays: [2, 5],
    equipment: ['dumbbell', 'band', 'kettlebell'],
    experience: 'intermediate',
  };
  const prevWeekSession = {
    date: '2026-11-16',
    week: '2026-W47',
    day: 1,
    sessionType: 'training',
    theme: 'Day A 分腿蹲與上肢拉',
    routine: [...DAILY_WARMUP_IDS, 'bf_B01', 'dead_bug'],
    prescriptions: [
      ...DAILY_WARMUP_IDS.map(id => ({ id, sets: 1, value: '6', unit: 'reps', restSeconds: 0, perSide: false, phase: 'warmup' })),
      { id: 'bf_B01', sets: 3, value: '8', unit: 'reps', restSeconds: 60, perSide: true, phase: 'strength' },
      { id: 'dead_bug', sets: 2, value: '10', unit: 'reps', restSeconds: 30, perSide: true, phase: 'accessory' },
    ],
  };

  const prompt = buildAIPeriodChunkPrompt({
    chunkDates: ['2026-11-23', '2026-11-24', '2026-11-25'],
    chunkIndex: 1,
    totalChunks: 3,
    policies: [
      { date: '2026-11-23', day: 1, week: '2026-W48', protected: false, isTrainingDay: true, isCourtDay: false, warmupMode: 'daily_warmup', warmupMinutes: 10, remainingMinutes: 24, remainingSlots: 16 },
      { date: '2026-11-24', day: 2, week: '2026-W48', protected: false, isTrainingDay: true, isCourtDay: true, warmupMode: 'daily_warmup', warmupMinutes: 10, remainingMinutes: 24, remainingSlots: 16 },
      { date: '2026-11-25', day: 3, week: '2026-W48', protected: false, isTrainingDay: true, isCourtDay: false, warmupMode: 'daily_warmup', warmupMinutes: 10, remainingMinutes: 24, remainingSlots: 16 },
    ],
    exercises,
    profile: { context: fullContext, focus: 'balanced', time: '35' },
    time: 35,
    previousSessions: [prevWeekSession],
    includeReport: true,
  });

  assert.ok(Buffer.byteLength(prompt, 'utf8') <= 56000, 'Prompt must stay <= 56KB');
  assert.match(prompt, /A\/B 日分流原則/);
  assert.match(prompt, /多週漸進節奏/);
  assert.match(prompt, /competitionDaysAway <= 7/);
  assert.match(prompt, /estMin/);
  assert.match(prompt, /jumpContacts/);

  // Extract candidate JSON array from prompt
  const candidateSection = prompt.split('【可用候選動作清單（ID 必須完全一致）】')[1].split('【輸出格式】')[0];
  const jsonStart = candidateSection.indexOf('[{');
  assert.ok(jsonStart >= 0, 'Candidate JSON array should be present');
  const candidates = JSON.parse(candidateSection.slice(jsonStart).trim());
  assert.ok(candidates.length > 20, 'Should serialize eligible candidates');

  for (const candidate of candidates) {
    assert.equal(typeof candidate.estMin, 'number', `${candidate.id} should include numeric estMin`);
    assert.ok(candidate.estMin > 0, `${candidate.id} estMin should be > 0`);
    assert.ok(Array.isArray(candidate.parts), `${candidate.id} should include parts array`);
    assert.ok(candidate.parts.length <= 3, `${candidate.id} parts should be compact (<= 3)`);
    assert.equal('cue' in candidate, false, `${candidate.id} must omit cue`);
    assert.equal('equipmentOptions' in candidate, false, `${candidate.id} must omit equipmentOptions`);
  }

  const jumpCandidate = candidates.find(item => item.id === 'bf_E02');
  assert.ok(jumpCandidate, 'Jump candidate bf_E02 should be present');
  assert.ok(jumpCandidate.jumpContacts > 0, 'Jump candidate must expose jumpContacts > 0');

  const nonJumpCandidate = candidates.find(item => item.id === 'bf_B01');
  assert.ok(nonJumpCandidate, 'Strength candidate bf_B01 should be present');
  assert.equal('jumpContacts' in nonJumpCandidate, false, 'Non-jump candidate must omit jumpContacts');
  assert.ok(nonJumpCandidate.parts.length > 0, 'Strength candidate should include primary parts');

  // Verify compactPreviousSessions keeps clean mainIds & themes without duplicating the 8 locked warm-up IDs
  const profileSection = prompt.split('【學員資料、近 28 天真實紀錄與前期課表】\n')[1].split('\n\n【專業排課約束】')[0];
  const profilePayload = JSON.parse(profileSection);
  assert.equal(profilePayload.previousSessions.length, 1);
  assert.equal(profilePayload.previousSessions[0].theme, 'Day A 分腿蹲與上肢拉');
  assert.deepEqual(profilePayload.previousSessions[0].mainIds, ['bf_B01', 'dead_bug']);
});

test('generateAIPeriodPlan with refineDates and baseSessions only regenerates affected chunk and preserves untouched days byte-for-byte', async () => {
  const context = {
    ...DEFAULT_PLANNING_CONTEXT,
    trainingDays: [1, 2, 3, 4, 5],
    badmintonDays: [2, 5],
    equipment: ['dumbbell', 'band'],
  };

  // Generate an initial 14-day (2-chunk) AI plan as baseSessions
  const initial = await generateAIPeriodPlan({
    exercises,
    profile: { context, focus: 'balanced', time: '35' },
    range: { from: '2026-11-23', to: '2026-12-06' },
    today: '2026-11-23',
    lang: 'zh',
    callChunk: async ({ prompt, includeReport }) => mockChunkResponse(prompt, includeReport),
  });
  assert.equal(initial.sessions.length, 14);

  // Now selectively refine ONLY 2026-11-26 (Thursday in Week 1 / Chunk 0).
  // Week 2 (Chunk 1: 2026-11-30 .. 2026-12-06) has ZERO refineDates and MUST be skipped completely.
  const targetDate = '2026-11-26';
  const chunkCalls = [];
  const refined = await generateAIPeriodPlan({
    exercises,
    profile: { context, focus: 'balanced', time: '35' },
    range: { from: '2026-11-23', to: '2026-12-06' },
    today: '2026-11-23',
    lang: 'zh',
    refineDates: [targetDate],
    baseSessions: initial.sessions,
    baseCoachReport: initial.coachReport,
    userMessage: '11/26 改為輕量核心與肩胛穩定',
    callChunk: async ({ prompt, includeReport, chunkIndex, from, to }) => {
      chunkCalls.push({ chunkIndex, from, to, includeReport, prompt });
      const match = prompt.match(/editableDates 輸出 days 陣列（每天恰一筆，日期必須完全一致，不可包含受保護日期）：\n(\[.*\])/);
      assert.ok(match, 'Prompt should contain editableDates JSON');
      const editableDates = JSON.parse(match[1]);
      assert.deepEqual(editableDates.map(item => item.date), [targetDate], 'Only the selected refineDate should be sent as editable');

      // Locked untouched sessions must appear in previousSessions so Gemini maintains weekly balance
      const profileSection = prompt.split('【學員資料、近 28 天真實紀錄與前期課表】\n')[1].split('\n\n【專業排課約束】')[0];
      const profilePayload = JSON.parse(profileSection);
      const prevDates = new Set(profilePayload.previousSessions.map(item => item.date));
      assert.equal(prevDates.has('2026-11-23'), true, 'Locked same-week sibling day should be in previousSessions');
      assert.equal(prevDates.has('2026-11-30'), true, 'Locked week-2 day should be in previousSessions');

      return {
        days: [{
          date: targetDate,
          name: '微調後的核心與肩胛日',
          theme: '核心抗旋與肩胛控制（微調版）',
          concept: '減輕腿部負擔，專注軀幹穩定。',
          coachAdvice: '動作放慢並配合穩定呼吸。',
          sessionType: 'training',
          warmupNote: '先完成八段動態暖身。',
          cooldownNote: '緩慢伸展胸椎收尾。',
          routine: ['dead_bug'],
          prescriptions: [
            { id: 'dead_bug', sets: 3, value: '10', unit: 'reps', restSeconds: 30, perSide: true, phase: 'accessory' },
          ],
        }],
        ...(includeReport ? {
          report: {
            reviewAndPraise: '已依你的需求精準微調 11/26，同時完整保留其他日期的課表結構！',
            reminders: ['11/26 已調整為核心與肩胛主軸，其餘日期維持原計畫。'],
            planOverview: '兩週課表在鎖定其餘日期下完成單日微調。',
            checkpoints: '觀察 11/26 調整後隔日週五球局的肩核心感受。',
          },
        } : {}),
      };
    },
  });

  // Only Chunk 0 should have been called, and it MUST request the updated coach report (final active chunk)
  assert.equal(chunkCalls.length, 1, 'Should ONLY call Gemini for the chunk containing refineDates');
  assert.equal(chunkCalls[0].chunkIndex, 0);
  assert.equal(chunkCalls[0].includeReport, true, 'Final active chunk must regenerate coachReport');
  assert.equal(refined.sessions.length, 14);
  assert.match(refined.coachReport.reviewAndPraise, /11\/26/);

  // Refined date should reflect the new plan (with locked 8-item warm-up intact)
  const updatedDay = refined.sessions.find(day => day.date === targetDate);
  assert.equal(updatedDay.theme, '核心抗旋與肩胛控制（微調版）');
  assert.equal(isDailyWarmupComplete(updatedDay), true);
  assert.ok(updatedDay.routine.includes('dead_bug'));

  // Every other date across BOTH chunks must be preserved byte-for-byte!
  for (const baseDay of initial.sessions) {
    if (baseDay.date === targetDate) continue;
    const actualDay = refined.sessions.find(day => day.date === baseDay.date);
    assert.deepEqual(actualDay, baseDay, `Untouched date ${baseDay.date} must be preserved byte-for-byte`);
  }
});

test('resolveChunkDayPolicies keeps Weeks 2–4 training days as daily_warmup + training despite 4–5 trainingDays, 2–3 hard court days, and fatigued today readiness', async () => {
  const today = '2026-11-23'; // Monday
  const context = {
    ...DEFAULT_PLANNING_CONTEXT,
    trainingDays: [1, 2, 3, 4, 5],
    badmintonDays: [2, 3, 5],
    badmintonMinutes: 120,
    badmintonIntensity: 'hard',
    equipment: ['dumbbell', 'band'],
    recoveryState: 'normal',
  };
  const fatiguedToday = {
    date: today,
    sleepHours: 5,
    fatigue: 4,
    soreness: 3,
    symptoms: 'none',
    yesterdayCourtMinutes: 120,
    yesterdayCourtRpe: 8,
    todayCourtIntensity: 'none',
    schemaVersion: 1,
  };

  // 14-day & 28-day policy check across all chunks
  for (const spanTo of ['2026-12-06', '2026-12-20']) {
    const dates = enumeratePeriodDates({ from: today, to: spanTo });
    const chunks = splitPeriodIntoChunks(dates);
    for (let i = 0; i < chunks.length; i += 1) {
      const policies = resolveChunkDayPolicies(chunks[i].dates, {
        exercises,
        profile: { context, focus: 'strength' },
        time: 35,
        lang: 'zh',
        today,
        readiness: [fatiguedToday],
        chunkIndex: i,
        totalChunks: chunks.length,
      });

      for (const policy of policies) {
        if (!context.trainingDays.includes(policy.day)) {
          assert.equal(policy.warmupMode, 'none');
          assert.equal(policy.suggestedSessionType, 'rest');
          continue;
        }
        // Never produce bogus rest_recommended on chosen unrestricted training days
        assert.notEqual(policy.warmupMode, 'rest_recommended', `${policy.date} must not be rest_recommended`);
        assert.equal(policy.warmupMode, 'daily_warmup', `${policy.date} should keep daily_warmup`);

        if (policy.date === '2026-11-23' || policy.date === '2026-11-24') {
          // Today & tomorrow honor acute fatigue=4 protection
          assert.equal(policy.suggestedSessionType, 'recovery', `${policy.date} (acute) should suggest recovery`);
        } else {
          // Day 3+ and ALL of Weeks 2–4 (including hard court days!) must be goal-driven training
          assert.equal(policy.suggestedSessionType, 'training', `${policy.date} (future) should suggest training`);
        }
      }
    }
  }

  // End-to-end 28-day generateAIPeriodPlan: verify Weeks 2–4 editableDates sent to LLM have ZERO rest_recommended
  const seenChunks = [];
  const full28 = await generateAIPeriodPlan({
    exercises,
    profile: { context, focus: 'balanced', time: '35' },
    range: { from: today, to: '2026-12-20' },
    today,
    readiness: [fatiguedToday],
    lang: 'zh',
    callChunk: async ({ prompt, includeReport, chunkIndex }) => {
      const match = prompt.match(/editableDates 輸出 days 陣列（每天恰一筆，日期必須完全一致，不可包含受保護日期）：\n(\[.*\])/);
      assert.ok(match);
      seenChunks.push({ chunkIndex, editableDates: JSON.parse(match[1]) });
      return mockChunkResponse(prompt, includeReport);
    },
  });
  assert.equal(full28.sessions.length, 28);
  assert.equal(seenChunks.length, 4);
  for (const chunk of seenChunks.slice(1)) {
    const trainingPolicies = chunk.editableDates.filter(item => item.isTrainingDay);
    assert.equal(trainingPolicies.length, 5);
    assert.ok(trainingPolicies.every(item => item.warmupMode === 'daily_warmup' && item.suggestedSessionType === 'training'));
  }
});

test('resolveChunkDayPolicies preserves clinical restriction, competition rest (away 0–1), acute worsening symptoms, and multi-week recover progression', () => {
  const today = '2026-11-23'; // Monday
  const week1 = enumeratePeriodDates({ from: '2026-11-23', to: '2026-11-29' });
  const week2 = enumeratePeriodDates({ from: '2026-11-30', to: '2026-12-06' });
  const baseContext = {
    ...DEFAULT_PLANNING_CONTEXT,
    trainingDays: [1, 2, 3, 4, 5],
    badmintonDays: [2, 5],
    equipment: ['dumbbell', 'band'],
  };

  // 1) Explicit clinical restriction stays rest_recommended across all weeks
  for (const [idx, dates] of [week1, week2].entries()) {
    const restricted = resolveChunkDayPolicies(dates, {
      exercises,
      profile: { context: { ...baseContext, healthStatus: 'restricted' }, focus: 'balanced' },
      time: 30,
      today,
      chunkIndex: idx,
      totalChunks: 2,
    });
    for (const policy of restricted.filter(p => p.isTrainingDay)) {
      assert.equal(policy.warmupMode, 'rest_recommended');
      assert.equal(policy.suggestedSessionType, 'rest');
    }
  }

  // 2) Competition day (away=0) and pre-competition day (away=1) stay rest_recommended; earlier days stay training
  const compPolicies = resolveChunkDayPolicies(week1, {
    exercises,
    profile: { context: { ...baseContext, competitionDate: '2026-11-27' }, focus: 'balanced' },
    time: 30,
    today,
  });
  const byDate = Object.fromEntries(compPolicies.map(p => [p.date, p]));
  assert.equal(byDate['2026-11-23'].suggestedSessionType, 'training');
  assert.equal(byDate['2026-11-25'].suggestedSessionType, 'training');
  assert.equal(byDate['2026-11-26'].warmupMode, 'rest_recommended'); // away = 1
  assert.equal(byDate['2026-11-26'].suggestedSessionType, 'rest');
  assert.equal(byDate['2026-11-27'].warmupMode, 'rest_recommended'); // away = 0
  assert.equal(byDate['2026-11-27'].suggestedSessionType, 'rest');

  // 3) Today's worsening symptoms only pauses today & tomorrow (<= 1 day), NOT future dates
  const worseReadiness = {
    date: today,
    sleepHours: 7,
    fatigue: 2,
    soreness: 2,
    symptoms: 'worse',
    yesterdayCourtMinutes: 0,
    yesterdayCourtRpe: null,
    todayCourtIntensity: 'none',
    schemaVersion: 1,
  };
  const w1Symptoms = resolveChunkDayPolicies(week1, {
    exercises,
    profile: { context: baseContext, focus: 'balanced' },
    time: 30,
    today,
    readiness: [worseReadiness],
    chunkIndex: 0,
    totalChunks: 2,
  });
  assert.equal(w1Symptoms.find(p => p.date === '2026-11-23').warmupMode, 'rest_recommended');
  assert.equal(w1Symptoms.find(p => p.date === '2026-11-24').warmupMode, 'rest_recommended');
  assert.equal(w1Symptoms.find(p => p.date === '2026-11-25').warmupMode, 'daily_warmup');
  assert.equal(w1Symptoms.find(p => p.date === '2026-11-25').suggestedSessionType, 'training');

  // 4) Block-level recoveryState: 'recover' keeps Week 1 gentle ('recovery') and progresses Week 2 back to 'training'
  const recoverW1 = resolveChunkDayPolicies(week1, {
    exercises,
    profile: { context: { ...baseContext, recoveryState: 'recover' }, focus: 'balanced' },
    time: 30,
    today,
    chunkIndex: 0,
    totalChunks: 2,
  });
  const recoverW2 = resolveChunkDayPolicies(week2, {
    exercises,
    profile: { context: { ...baseContext, recoveryState: 'recover' }, focus: 'balanced' },
    time: 30,
    today,
    chunkIndex: 1,
    totalChunks: 2,
  });
  assert.ok(recoverW1.filter(p => p.isTrainingDay).every(p => p.warmupMode === 'daily_warmup' && p.suggestedSessionType === 'recovery'));
  assert.ok(recoverW2.filter(p => p.isTrainingDay).every(p => p.warmupMode === 'daily_warmup' && p.suggestedSessionType === 'training'));
});

test('buildAIPeriodChunkPrompt enforces goal-driven split training and baseline-vs-daily-readiness separation while keeping all safety guards', () => {
  const context = {
    ...DEFAULT_PLANNING_CONTEXT,
    trainingDays: [1, 2, 3, 4, 5],
    badmintonDays: [2, 5],
    equipment: ['dumbbell', 'band'],
  };
  const prompt = buildAIPeriodChunkPrompt({
    chunkDates: ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
    chunkIndex: 1,
    totalChunks: 4,
    policies: resolveChunkDayPolicies(
      ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'],
      { exercises, profile: { context, focus: 'strength' }, time: 35, today: '2026-11-23', chunkIndex: 1, totalChunks: 4 },
    ),
    exercises,
    profile: { context, focus: 'strength', time: '35' },
    time: 35,
    today: '2026-11-23',
    range: { from: '2026-11-23', to: '2026-12-20' },
    userGoal: '提升殺球與下肢急停爆發力',
    includeReport: true,
  });

  // Goal-driven split training & baseline vs daily auto-regulation
  assert.ok(!prompt.includes('每週通常安排 1–2 次主要肌力'), 'Old 1–2 strength-day cap must be removed');
  assert.match(prompt, /切勿無故將訓練日改為 sessionType="rest"/);
  assert.match(prompt, /基準課表 vs 單日即時微調原則/);
  assert.match(prompt, /Daily Readiness/);
  assert.match(prompt, /不要把該日取消成休息/);
  assert.match(prompt, /肌群／動作模式分流與強度波動/);
  assert.match(prompt, /A\/B 日分流原則/);

  // All core safety guards preserved verbatim
  assert.match(prompt, /切勿重複輸出這 8 個暖身 ID/);
  assert.match(prompt, /warmup → skill → strength → accessory → recovery → cooldown/);
  assert.match(prompt, /第一個 strength 動作\*\*必須提供 preparation 準備組\*\*/);
  assert.match(prompt, /上限 24 次，且不與跳繩 I04 同日/);
  assert.match(prompt, /只能引用 recentSummary 中真實存在的數字與事實/);
  assert.ok(Buffer.byteLength(prompt, 'utf8') <= 56000);
});

test('mergeAndValidateAIPeriodChunk strict mode throws AI_TRAINING_MAIN_MISSING when training day returns empty routine or only locked warm-up IDs', () => {
  const context = { ...DEFAULT_PLANNING_CONTEXT, trainingDays: [3], badmintonDays: [] };
  const date = '2026-12-09'; // Wednesday (ISO day 3)
  const policies = resolveChunkDayPolicies([date], {
    exercises,
    profile: { context, focus: 'balanced' },
    time: 45,
    today: date,
  });

  // Case 1: sessionType="training" with routine: []
  assert.throws(
    () => mergeAndValidateAIPeriodChunk({
      days: [{
        date,
        name: '核心抗旋與下肢推進',
        theme: '核心抗旋與下肢推進',
        concept: '強化單腿穩定與核心控制。',
        coachAdvice: '保持專注。',
        sessionType: 'training',
        warmupNote: '先完成八段動態暖身。',
        cooldownNote: '緩慢呼吸收操。',
        routine: [],
        prescriptions: [],
      }],
    }, {
      chunkDates: [date],
      policies,
      exercises,
      context,
      dailyTime: 45,
      reconcile: false,
    }),
    new RegExp(`AI_TRAINING_MAIN_MISSING:${date}`),
  );

  // Case 2: sessionType="training" returning only locked warm-up IDs
  assert.throws(
    () => mergeAndValidateAIPeriodChunk({
      days: [{
        date,
        name: '上肢推拉與旋轉肌穩定',
        theme: '上肢推拉與旋轉肌穩定',
        concept: '保護肩關節與穩定推拉。',
        coachAdvice: '控制動作節奏。',
        sessionType: 'training',
        warmupNote: '先完成八段動態暖身。',
        cooldownNote: '緩慢呼吸收操。',
        routine: [...DAILY_WARMUP_IDS],
        prescriptions: DAILY_WARMUP_IDS.map(id => ({
          id, sets: 1, value: '6', unit: 'reps', restSeconds: 0, perSide: false, phase: 'warmup',
        })),
      }],
    }, {
      chunkDates: [date],
      policies,
      exercises,
      context,
      dailyTime: 45,
      reconcile: false,
    }),
    new RegExp(`AI_TRAINING_MAIN_MISSING:${date}`),
  );
});

test('generateAIPeriodPlan retries with AI_TRAINING_MAIN_MISSING correction hint when attempt 0 returns empty training routine', async () => {
  const context = { ...DEFAULT_PLANNING_CONTEXT, trainingDays: [3], badmintonDays: [] };
  const date = '2026-12-09'; // Wednesday (ISO day 3)
  let attempts = 0;
  const seenPrompts = [];

  const result = await generateAIPeriodPlan({
    exercises,
    profile: { context, focus: 'balanced', time: '45' },
    range: { from: date, to: date },
    today: date,
    lang: 'zh',
    callChunk: async ({ prompt, includeReport }) => {
      attempts += 1;
      seenPrompts.push(prompt);
      if (attempts === 1) {
        return {
          days: [{
            date,
            name: '核心抗旋與下肢推進',
            theme: '核心抗旋與下肢推進',
            concept: '強化下肢推進與核心抗旋。',
            coachAdvice: '維持流暢節奏。',
            sessionType: 'training',
            warmupNote: '先完成八段動態暖身。',
            cooldownNote: '放鬆伸展收尾。',
            routine: [],
            prescriptions: [],
          }],
        };
      }
      return mockChunkResponse(prompt, includeReport);
    },
  });

  assert.equal(attempts, 2, 'Empty training routine on attempt 0 must trigger strict retry');
  assert.match(seenPrompts[1], /AI_TRAINING_MAIN_MISSING/);
  assert.match(seenPrompts[1], /34–43/);
  assert.match(seenPrompts[1], /NEVER return routine: \[\]/);
  const day = result.sessions[0];
  assert.equal(day.sessionType, 'training');
  assert.equal(isDailyWarmupComplete(day), true);
  const mainCount = day.prescriptions.filter(d => ['skill', 'strength', 'accessory'].includes(d.phase)).length;
  assert.ok(mainCount >= 1, `Expected real main training exercises after retry, got ${mainCount}`);
});

test('generateAIPeriodPlan reconciler populates balanced main exercises on persistent empty 45-min training days instead of collapsing to 7-min recovery', async () => {
  const { estimateSessionMinutes } = await import('../../src/domain/sessions.js');
  const { planningExercises } = await import('../../src/domain/planning.js');
  const context = {
    ...DEFAULT_PLANNING_CONTEXT,
    trainingDays: [3, 4, 5],
    badmintonDays: [5],
    equipment: ['dumbbell', 'band'],
  };
  const eligible = planningExercises(exercises, context);
  let attempts = 0;

  // Both Attempt 0 and Attempt 1 return sessionType="training" with routine: [] on all 3 days (including court day 12/11)
  const result = await generateAIPeriodPlan({
    exercises,
    profile: { context, focus: 'balanced', time: '45' },
    range: { from: '2026-12-09', to: '2026-12-11' },
    today: '2026-12-09',
    lang: 'zh',
    callChunk: async ({ includeReport }) => {
      attempts += 1;
      return {
        days: [
          {
            date: '2026-12-09',
            name: '核心抗旋與下肢推進',
            theme: '核心抗旋與下肢推進',
            concept: '強化單腿穩定。',
            coachAdvice: '維持控制。',
            sessionType: 'training',
            warmupNote: '八段動態暖身。',
            cooldownNote: '輕鬆收尾。',
            routine: [],
            prescriptions: [],
          },
          {
            date: '2026-12-10',
            name: '上肢推拉與旋轉肌穩定',
            theme: '上肢推拉與旋轉肌穩定',
            concept: '保護肩胛與旋轉肌。',
            coachAdvice: '控制動作幅度。',
            sessionType: 'training',
            warmupNote: '八段動態暖身。',
            cooldownNote: '輕鬆收尾。',
            routine: [],
            prescriptions: [],
          },
          {
            date: '2026-12-11',
            name: '下肢髖鉸鏈與步法協調',
            theme: '下肢髖鉸鏈與步法協調',
            concept: '球日銜接穩定控制。',
            coachAdvice: '保留餘力迎戰球局。',
            sessionType: 'training',
            warmupNote: '八段動態暖身。',
            cooldownNote: '輕鬆收尾。',
            routine: [],
            prescriptions: [],
          },
        ],
        ...(includeReport ? {
          report: {
            reviewAndPraise: '持續保持每週穩定訓練節奏很棒！',
            reminders: ['週五為球日，注意負荷分配。'],
            planOverview: '本週兼顧下肢推進、上肢推拉與核心穩定。',
            checkpoints: '觀察翌日肌肉反應調整強度。',
          },
        } : {}),
      };
    },
  });

  assert.equal(attempts, 2, 'Should retry once before deterministic reconciliation');
  assert.equal(result.sessions.length, 3);
  for (const day of result.sessions) {
    assert.equal(day.sessionType, 'training', `${day.date} must stay training instead of collapsing to recovery`);
    assert.equal(isDailyWarmupComplete(day), true, `${day.date} must preserve locked 8-item warm-up`);
    assert.deepEqual(day.routine.slice(0, 8), [...DAILY_WARMUP_IDS]);
    const mainDoses = day.prescriptions.filter(d => ['skill', 'strength', 'accessory'].includes(d.phase));
    assert.ok(mainDoses.length >= 2, `${day.date} should have >= 2 main exercises (got ${mainDoses.length})`);
    const mins = estimateSessionMinutes(day, eligible);
    assert.ok(mins >= 15 && mins <= 45, `${day.date} should be 15–45 min (got ${mins}m)`);
    const firstStrength = day.prescriptions.find(d => d.phase === 'strength');
    if (firstStrength) {
      assert.ok(firstStrength.preparation, `${day.date} first strength move must include preparation`);
    }
  }

  // Verify true fallback to recovery ONLY when remainingMinutes < 5
  const tightPolicy = [{
    date: '2026-12-09',
    day: 3,
    week: '2026-W50',
    protected: false,
    isTrainingDay: true,
    isCourtDay: false,
    warmupMode: 'daily_warmup',
    warmupMinutes: 6,
    remainingMinutes: 3,
    remainingSlots: 16,
    suggestedSessionType: 'training',
  }];
  const tightResult = mergeAndValidateAIPeriodChunk({
    days: [{
      date: '2026-12-09',
      name: '短時間日',
      theme: '短時間活動',
      concept: '',
      coachAdvice: '',
      sessionType: 'training',
      warmupNote: '八段動態暖身。',
      cooldownNote: '放鬆收尾。',
      routine: [],
      prescriptions: [],
    }],
  }, {
    chunkDates: ['2026-12-09'],
    policies: tightPolicy,
    exercises,
    context,
    dailyTime: 10,
    reconcile: true,
  });
  assert.equal(tightResult.sessions[0].sessionType, 'recovery', 'Should fall back to recovery when remainingMinutes < 5');
});

test('buildAIPeriodChunkPrompt with time=45 specifies 34–43 min target duration band, 4–6 main exercise count, and forbids empty training routines', () => {
  const context = {
    ...DEFAULT_PLANNING_CONTEXT,
    trainingDays: [1, 2, 3, 4, 5],
    badmintonDays: [2, 5],
    equipment: ['dumbbell', 'band'],
  };
  const dates = ['2026-12-09', '2026-12-10', '2026-12-11'];
  const policies = resolveChunkDayPolicies(dates, {
    exercises,
    profile: { context, focus: 'balanced' },
    time: 45,
    today: '2026-12-09',
  });
  const prompt = buildAIPeriodChunkPrompt({
    chunkDates: dates,
    policies,
    exercises,
    profile: { context, focus: 'balanced', time: '45' },
    time: 45,
    today: '2026-12-09',
    includeReport: true,
  });

  assert.ok(!prompt.includes('（上限，不必用滿）'), 'Timid under-fill phrasing must be removed');
  assert.match(prompt, /34–43 分鐘/);
  assert.match(prompt, /4–6 項主訓練動作/);
  assert.match(prompt, /絕對不可輸出空的 routine: \[\]/);
  assert.match(prompt, /絕不可用於 sessionType="training"/);
  assert.ok(Buffer.byteLength(prompt, 'utf8') <= 56000, 'Prompt must stay within 56KB budget');
});



