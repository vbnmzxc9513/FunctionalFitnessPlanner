import { getWeekString, isCalendarDate, localDate } from './dates.js';
import { competitionDaysAway, normalizePlanningContext, planningExercises } from './planning.js';
import { enumeratePeriodDates, normalizePlanningRange, preservePeriodSession, sanitizePeriodSession } from './periodPlanning.js';
import { generateTemplatePlan, planningRestriction } from './templatePlanner.js';
import { createMobilityContext } from './mobility.js';
import { recoveryDecision } from './recovery.js';
import { DAILY_WARMUP_IDS, dailyWarmupPrescriptions, isDailyWarmupComplete } from './quickWorkouts.js';
import { DEFAULT_MAX_PROMPT_BYTES, selectPromptCandidates, utf8Bytes } from './promptCandidates.js';
import { exerciseTrainingTargets } from './trainingTargets.js';
import { exerciseBodyParts } from './exerciseTags.js';
import { doseSeconds, estimateSessionMinutes, sessionSections } from './sessions.js';
import { MAX_DAY_EXERCISES } from './plannerLimits.js';
import { exercisePhase, SESSION_PHASES, SESSION_TYPES } from './phases.js';
import { prescription } from './training.js';
import { summarizeRecentPerformance } from './periodAnalytics.js';
import { libraryGroups } from './library.js';

const LOCKED_WARMUP_SET = new Set(DAILY_WARMUP_IDS);
const DAY_MS = 86400000;
const daysApart = (later, earlier) => Math.round((Date.parse(`${later}T12:00:00Z`) - Date.parse(`${earlier}T12:00:00Z`)) / DAY_MS);
const isoDay = date => new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
const weekFor = date => getWeekString(new Date(`${date}T12:00:00`));

const REPORT_HEADINGS = {
  zh: {
    reviewAndPraise: '前期表現回顧與鼓勵',
    reminders: '本期重點提醒',
    planOverview: '本段訓練藍圖',
    checkpoints: '執行檢核與調整建議',
  },
  en: {
    reviewAndPraise: 'Recent Progress & Encouragement',
    reminders: 'Key Reminders',
    planOverview: 'Period Training Blueprint',
    checkpoints: 'Checkpoints & Next Steps',
  },
};

export const MAX_CONCLUSION_CHARS = 3800;

/** Split 1–28 calendar dates into contiguous ISO-week chunks (max 7 days each). */
export function splitPeriodIntoChunks(dates = []) {
  const chunks = [];
  for (const date of dates) {
    if (!isCalendarDate(date)) throw new Error('INVALID_PLANNING_RANGE');
    const week = weekFor(date);
    const current = chunks.at(-1);
    if (current && current.week === week && current.dates.length < 7) {
      current.dates.push(date);
    } else {
      chunks.push({ week, dates: [date] });
    }
  }
  return chunks;
}

/** Exact minute cost of the locked 8-item dynamic warm-up inside a session. */
export function lockedWarmupMinutes(exercises, phase = 'warmup') {
  const prescriptions = dailyWarmupPrescriptions(phase);
  const session = {
    sessionType: phase === 'recovery' ? 'recovery' : 'training',
    routine: prescriptions.map(dose => dose.id),
    prescriptions,
  };
  const section = sessionSections(session, exercises, 1).find(item => item.phase === phase);
  return section ? Math.ceil(section.seconds / 60) : 10;
}

const MAIN_TRAINING_PHASES = new Set(['skill', 'strength', 'accessory']);

function trainingDurationTargets(dailyTime, exercises) {
  const safeTime = Number(dailyTime) || 30;
  const targetMin = safeTime >= 25
    ? Math.max(lockedWarmupMinutes(exercises) + 8, Math.round(safeTime * 0.75))
    : Math.max(5, Math.round(safeTime * 0.7));
  const targetMax = Math.max(targetMin, safeTime - 2);
  const mainCountHint = safeTime >= 40 ? '4–6' : safeTime >= 25 ? '3–5' : '2–3';
  return { targetMin, targetMax, mainCountHint };
}

/** Estimate total minutes occupied by user-pinned daily must-have warm-up & exercises. */
export function estimateDailyRequiredMinutes(exercises = {}, context = {}) {
  const normalized = normalizePlanningContext(context);
  const eligible = planningExercises(exercises, normalized);
  const lockedWarmupSet = new Set(DAILY_WARMUP_IDS);
  const lockedDoses = normalized.dailyRequiredWarmup ? dailyWarmupPrescriptions('warmup') : [];
  const extraDoses = normalized.dailyRequiredExerciseIds
    .filter(id => Object.hasOwn(eligible, id) && !(normalized.dailyRequiredWarmup && lockedWarmupSet.has(id)))
    .map(id => {
      const ex = eligible[id];
      const starter = ex.prescription || prescription(id, ex.type, 1, ex);
      const phase = exercisePhase({ sessionType: 'training' }, id, ex);
      return {
        id,
        sets: Math.max(1, Math.min(5, Math.round(Number(starter.sets) || 2))),
        value: String(starter.value ?? '8'),
        unit: ['reps', 'seconds', 'minutes', 'breaths'].includes(starter.unit) ? starter.unit : 'reps',
        restSeconds: Math.max(0, Math.min(300, Math.round(Number(starter.restSeconds) || 30))),
        perSide: !!starter.perSide,
        phase,
      };
    });
  const prescriptions = [...lockedDoses, ...extraDoses];
  if (!prescriptions.length) return 0;
  return estimateSessionMinutes(
    { sessionType: 'training', routine: prescriptions.map(d => d.id), prescriptions },
    eligible,
  );
}

/**
 * Evaluate deterministic policy per date in a chunk.
 * Uses templatePlanner only as a sanitized fallback reference—never allowing
 * templatePlanner's 1–2 strength-day cap, court-day ban, or today's transient
 * readiness to turn user-selected future training days into rest/recovery.
 */
export function resolveChunkDayPolicies(weekDates, {
  exercises = {},
  profile = {},
  time = 30,
  lang = 'zh',
  today = localDate(),
  protectedDates = [],
  existingSessions = {},
  historySessions = [],
  logs = [],
  progressByWeek = {},
  readiness = [],
  chunkIndex = 0,
  totalChunks = 1,
} = {}) {
  const safeToday = isCalendarDate(today) ? today : localDate();
  const context = normalizePlanningContext(profile?.context);
  const focus = ['balanced', 'strength', 'stability', 'coordination'].includes(profile?.focus) ? profile.focus : 'balanced';
  const protectedSet = new Set(protectedDates);
  const week = weekFor(weekDates[0]);
  const dailyTime = Number(time);
  const eligible = planningExercises(exercises, context);
  const allWarmupEligible = DAILY_WARMUP_IDS.every(id => Object.hasOwn(eligible, id));
  const clinicalMode = planningRestriction(context);
  const isClinicallyRestricted = clinicalMode !== 'normal';
  const recovery = recoveryDecision(context);
  const acuteMobility = createMobilityContext({
    date: safeToday,
    today: safeToday,
    logs,
    readiness,
    exercises,
    context,
  });

  const chunkHasAcuteDay = weekDates.some(date => daysApart(date, safeToday) <= 1);
  const logList = Array.isArray(logs) ? logs : Object.values(logs || {});
  const referenceLogs = chunkHasAcuteDay
    ? logs
    : logList.filter(record => record?.symptoms !== 'worse' && record?.nextDay !== 'worse');

  const reference = generateTemplatePlan(exercises, context, dailyTime, lang, {
    currentDate: safeToday,
    currentWeek: week,
    focus,
    calendarDays: [1, 2, 3, 4, 5, 6, 7],
    inRangeDates: weekDates,
    protectedDates: [...protectedSet],
    previousSessions: historySessions,
    logs: referenceLogs,
    progressByWeek,
    readiness: chunkHasAcuteDay ? readiness : [],
    lastWeekFeedback: progressByWeek[getWeekString(new Date(`${weekDates[0]}T12:00:00`), -1)]?.feedbackValue,
    previousPlan: { schedule: historySessions.filter(session => session.date < weekDates[0] && session.date <= safeToday) },
  });

  const warmupMinutes = lockedWarmupMinutes(exercises, 'warmup');
  const canUseDailyWarmup = context.dailyRequiredWarmup !== false
    && dailyTime >= 15
    && allWarmupEligible;
  // For multi-week plans (> 1 chunk), block-level conservative pacing keeps Week 1 gentle
  // and lets Weeks 2+ progress back toward training unless clinically restricted.
  const isBlockRecoveryChunk = (context.recoveryState === 'recover' || recovery.limited)
    && (chunkIndex === 0 || totalChunks <= 1);

  return weekDates.map(date => {
    const day = isoDay(date);
    const isProtected = protectedSet.has(date) && !!existingSessions[date];
    const isTrainingDay = context.trainingDays.includes(day);
    const isCourtDay = context.badmintonDays.includes(day);
    const expected = reference.schedule.find(item => item.day === day);
    const away = competitionDaysAway(context.competitionDate, date);

    if (isProtected) {
      return {
        date,
        day,
        week,
        protected: true,
        isTrainingDay,
        isCourtDay,
        competitionDaysAway: away,
        warmupMode: 'protected',
        warmupMinutes: 0,
        remainingMinutes: 0,
        remainingSlots: 0,
        suggestedSessionType: existingSessions[date]?.sessionType || 'training',
      };
    }

    if (!isTrainingDay) {
      return {
        date,
        day,
        week,
        protected: false,
        isTrainingDay: false,
        isCourtDay,
        competitionDaysAway: away,
        warmupMode: 'none',
        warmupMinutes: 0,
        remainingMinutes: 0,
        remainingSlots: 0,
        suggestedSessionType: 'rest',
      };
    }

    const daysFromToday = daysApart(date, safeToday);
    const isAcuteNearToday = daysFromToday <= 1;
    const isCompetitionRest = away !== null && (away === 0 || away === 1);
    const isPostCompetitionRecovery = away !== null && away < 0 && away >= -2;
    const isAcuteSymptomsRest = isAcuteNearToday && acuteMobility.recentSymptoms;
    const isAcuteRecoveryOnly = isAcuteNearToday && acuteMobility.recoveryOnly;

    let warmupMode;
    let suggestedSessionType;
    if (isClinicallyRestricted || isCompetitionRest || isAcuteSymptomsRest) {
      warmupMode = 'rest_recommended';
      suggestedSessionType = 'rest';
    } else {
      warmupMode = canUseDailyWarmup ? 'daily_warmup' : 'custom';
      if (isAcuteRecoveryOnly || isPostCompetitionRecovery || isBlockRecoveryChunk) {
        suggestedSessionType = 'recovery';
      } else {
        suggestedSessionType = 'training';
      }
    }

    // Reserve 1 minute for the session transition allowance in estimateSessionMinutes.
    const remainingMinutes = warmupMode === 'daily_warmup'
      ? Math.max(0, dailyTime - warmupMinutes - 1)
      : Math.max(0, dailyTime - 1);

    const policy = {
      date,
      day,
      week,
      protected: false,
      isTrainingDay: true,
      isCourtDay,
      competitionDaysAway: away,
      warmupMode,
      warmupMinutes: warmupMode === 'daily_warmup' ? warmupMinutes : 0,
      remainingMinutes,
      remainingSlots: warmupMode === 'daily_warmup' ? MAX_DAY_EXERCISES - DAILY_WARMUP_IDS.length : MAX_DAY_EXERCISES,
      suggestedSessionType,
    };
    Object.defineProperty(policy, '_referenceSession', { value: expected || null, enumerable: false });
    return policy;
  });
}

function estimateCandidateMinutes(id, exercise) {
  const starter = exercise?.prescription || prescription(id, exercise?.type, 1, exercise);
  if (!starter || starter.sets == null || starter.value == null) return 1;
  const seconds = doseSeconds(starter, exercise, false);
  if (!Number.isFinite(seconds) || seconds <= 0) return 1;
  return Math.round((seconds / 60) * 10) / 10;
}

function compactPreviousSessions(sessions = [], chunkDates = []) {
  const byDate = new Map();
  for (const session of sessions) {
    if (session && isCalendarDate(session.date)) byDate.set(session.date, session);
  }
  const allSorted = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
  let selected = allSorted.slice(-21);
  if (allSorted.length > 21 && Array.isArray(chunkDates) && chunkDates.length) {
    const startMs = Date.parse(`${chunkDates[0]}T12:00:00Z`) - 14 * DAY_MS;
    const endMs = Date.parse(`${chunkDates.at(-1)}T12:00:00Z`) + 7 * DAY_MS;
    const near = allSorted.filter(session => {
      const ms = Date.parse(`${session.date}T12:00:00Z`);
      return ms >= startMs && ms <= endMs;
    });
    if (near.length) {
      selected = near.slice(-21);
    }
  }
  return selected.map(session => {
    const routine = Array.isArray(session.routine) ? session.routine : [];
    const sessionType = session.sessionType || (routine.length ? 'training' : 'rest');
    const mainIds = routine.filter(id => !LOCKED_WARMUP_SET.has(id));
    const mainDoses = (Array.isArray(session.prescriptions) ? session.prescriptions : [])
      .filter(dose => dose && !LOCKED_WARMUP_SET.has(dose.id))
      .map(dose => [dose.id, dose.sets ?? null, dose.value ?? null, dose.unit ?? null, dose.phase ?? null]);
    return {
      date: session.date,
      day: session.day,
      ...(session.week ? { week: session.week } : {}),
      sessionType,
      theme: String(session.theme || '').slice(0, 60),
      mainIds,
      ...(mainDoses.length ? { mainDoses } : {}),
    };
  });
}

/**
 * Build a budgeted UTF-8 prompt (<= 56 KB) for one weekly chunk of a 1–28 day AI plan.
 */
export function buildAIPeriodChunkPrompt({
  chunkDates,
  chunkIndex = 0,
  totalChunks = 1,
  policies = [],
  exercises = {},
  profile = {},
  time = 30,
  lang = 'zh',
  today = localDate(),
  range,
  userGoal = '',
  userMessage = '',
  recentSummary = null,
  previousSessions = [],
  includeReport = false,
  correctionHint = '',
} = {}) {
  const context = normalizePlanningContext(profile?.context);
  const focus = ['balanced', 'strength', 'stability', 'coordination'].includes(profile?.focus) ? profile.focus : 'balanced';
  const eligible = planningExercises(exercises, context);
  const dailyTime = Number(time);
  const hasCustomWarmupDays = policies.some(item => item.warmupMode === 'custom');

  const specificTargets = (id, exercise) => exerciseTrainingTargets(id, exercise)
    .filter(region => context.targetRegions.includes(region) && !['legs', 'posterior', 'upper', 'core'].includes(region));

  const candidateEntries = Object.entries(eligible)
    .filter(([, exercise]) => exercise.active !== false && !exercise.deleted)
    // Always keep DAILY_WARMUP_IDS when any custom-warmup day exists; when all active days lock daily_warmup,
    // omitting the 8 locked IDs saves prompt bytes and prevents accidental duplication.
    .filter(([id]) => hasCustomWarmupDays || !LOCKED_WARMUP_SET.has(id))
    .map(([id, exercise]) => [
      id,
      exercise,
      {
        id,
        name: exercise.name,
        type: exercise.type,
        category: exercise.category || 'custom',
        parts: exerciseBodyParts(id, exercise).slice(0, 3),
        estMin: estimateCandidateMinutes(id, exercise),
        ...(exercise.jumpContacts > 0 ? { jumpContacts: exercise.jumpContacts } : {}),
        ...(exercise.advanced ? { advanced: true } : {}),
        ...(exercise.priority ? { priority: true } : {}),
        ...(libraryGroups(exercise).length ? { favorite: true } : {}),
        ...(exercise.requiresPartner ? { requiresPartner: true } : {}),
        ...(exercise.shoulderLoaded ? { shoulderLoaded: true } : {}),
        ...(exercise.restrictionTags?.length ? { restrictionTags: exercise.restrictionTags } : {}),
        ...(exercise.prescription
          ? { starterDose: ['sets', 'value', 'unit', 'restSeconds', 'perSide'].map(key => exercise.prescription[key] ?? null) }
          : {}),
        ...(specificTargets(id, exercise).length ? { trainingTargets: specificTargets(id, exercise) } : {}),
      },
    ]);

  const editableDates = policies.filter(item => !item.protected);
  const summaryPayload = recentSummary || summarizeRecentPerformance({ today, context, exercises });

  const assemblePrompt = (candidatesJson, candidateNotice = '') => {
    const reportInstructions = includeReport
      ? `
【個人化教練總結報告（務必填寫 report 物件）】
語氣要求：溫暖、有鼓勵性、具體且有科學依據；像一位真正關心學員進步的羽球專項體能教練。
嚴格守則：只能引用 recentSummary 中真實存在的數字與事實，絕對不可編造完成天數、次數或進步幅度；不做醫療診斷，不誇大療效。
- reviewAndPraise（120–240字）：回顧近 28 天真實表現並給予真誠肯定（若有完成紀錄／實做組數／穩定訓練日，具體稱讚這份累積；若 hasHistory=false，溫和鼓勵學員從這份課表建立第一階段基準）。
- reminders（2–4 條簡短具體提醒陣列）：點出這段期間的球日負荷銜接、疲勞或痠痛注意、較久未練的活動度部位（參考 mobilityGaps）、或器材／健康限制取捨。
- planOverview（100–200字）：說明這整段 ${range?.from || chunkDates[0]} 至 ${range?.to || chunkDates.at(-1)} 課表的核心主軸，如何兼顧羽球下肢煞車／蹬伸、髖鉸鏈、上肢推拉、肩胛核心與八大活動度輪替。
- checkpoints（60–120字）：提醒學員在期中與期末觀察什麼具體指標（例如動作品質、餘力、翌日反應）來決定下階段調整。`
      : '';

    const correctionBlock = correctionHint
      ? `\n【前次輸出修正要求（務必修正以下問題）】\n${correctionHint}\n`
      : '';

    const eligibleRequired = context.dailyRequiredExerciseIds
      .filter(id => Object.hasOwn(eligible, id) && !(context.dailyRequiredWarmup && LOCKED_WARMUP_SET.has(id)));
    const dailyRequiredBlock = eligibleRequired.length
      ? `\n【使用者設定的每日必須動作（務必納入每個 training 訓練日）】\n以下動作由使用者鎖定為每日必須（ID 必須完全一致）：${JSON.stringify(eligibleRequired.map(id => ({ id, name: eligible[id].name, category: eligible[id].category || 'custom' })))}。\n- 每個 sessionType="training" 的日期都必須包含上述動作，並預留對應時間與劑量。\n- 若其中屬於安全活動度／伸展／呼吸（非肌力／跳躍／上下肢負重），也可在時間允許時納入 sessionType="recovery" 日。\n`
      : '';
    const warmupRuleIntro = context.dailyRequiredWarmup
      ? `使用者已勾選「八段動態拉伸為每日暖身必須」。`
      : `使用者本次未鎖定八段動態拉伸，請依各日訓練主題在每個 training 日自行安排合適的 warmup 動作。`;
    const { targetMin, targetMax, mainCountHint } = trainingDurationTargets(dailyTime, exercises);

    return `你是一位專業且溫暖的羽球功能性體能教練，正在為學員規劃日期原生課表（第 ${chunkIndex + 1} / ${totalChunks} 週，完整期間 ${range?.from || chunkDates[0]} 至 ${range?.to || chunkDates.at(-1)}）。
你的目標是全面照顧羽球運動表現：下肢蹲／分腿煞車與蹬伸、髖鉸鏈（臀腿後）、上肢推與拉、肩胛／旋轉肌／前鋸肌穩定、核心抗旋轉、低量步法／爆發協調，以及八大關節活動度（胸椎、肩胸、髖前側、髖旋轉、內收肌、股四頭、腿後側、踝小腿）輪替。

【本次需編排的日期與規則】
今天：${today}；每日額外體能時間上限：${dailyTime} 分鐘（sessionType="training" 訓練日目標總時長 **${targetMin}–${targetMax} 分鐘**，含暖身；除非 recoveryState="reduce"，請確實填滿目標時長帶，**絕對不可將訓練日留空**）；目標方向：${focus}。
僅為以下 editableDates 輸出 days 陣列（每天恰一筆，日期必須完全一致，不可包含受保護日期）：
${JSON.stringify(editableDates)}

【每日必須與暖身規則（非常重要）】
${warmupRuleIntro}
1. 凡是 warmupMode === "daily_warmup" 的日期：系統會自動在開頭加入標準八段動態暖身（動態嬰兒式後坐、偉大拉伸、貓牛式、徒手Y/T、前鋸肌牆推、胸椎開書、90/90髖轉換、下犬式交替踩跟，共 8 項獨立紀錄，已占用約 ${lockedWarmupMinutes(exercises)} 分鐘）。
   - 若你將該日排為 sessionType="training"：**絕對不可輸出空的 routine: [] / prescriptions: [] 或只放暖身／收操**！必須輸出 ${mainCountHint} 項主訓練動作（phase 限用 skill / strength / accessory，依每日時長排 2–4 組）＋ 1–2 項 cooldown 拉伸，讓含八段暖身後的總時長紮實落在 **${targetMin}–${targetMax} 分鐘**（且不超過 ${dailyTime} 分鐘）；**切勿重複輸出這 8 個暖身 ID**，且剩餘動作總時間不可超過 remainingMinutes、數量不可超過 remainingSlots。
   - 若你將該日排為 sessionType="recovery"：系統自動以這 8 項動態拉伸作為主要恢復內容，僅此恢復情境（或 rest 日）才可將 routine/prescriptions 留空陣列 []，也可再補 1–2 項安全 cooldown 拉伸（不可放肌力／跳躍／上肢負重）。
   - 若你將該日排為 sessionType="rest"：routine 與 prescriptions 必須皆為空陣列 []。**留空 routine: [] 僅限 sessionType="rest" 或依賴八段流程的 sessionType="recovery"，絕不可用於 sessionType="training"。**
2. 凡是 warmupMode === "custom" 的日期（未鎖定八段暖身／短課／受限恢復／健康限制／未確認熟悉的賽前）：系統不鎖定八段暖身。若排 training 須自行包含至少 1 項安全 warmup 動作與 ${mainCountHint} 項主訓練動作（不可留空）；若排 recovery 僅用 warmup/recovery/cooldown；若受限嚴重則排 rest。
3. 凡是 warmupMode === "none"（非可訓練星期）：必須輸出 sessionType="rest"、routine=[]、prescriptions=[]。
4. 若 warmupMode === "rest_recommended"：建議安排 sessionType="rest"（routine=[]）；若安排極輕 recovery，必須提供 1–2 項安全活動度／呼吸動作（不可留空陣列），並於 coachAdvice 說明原因。
${dailyRequiredBlock}
【學員資料、近 28 天真實紀錄與前期課表】
${JSON.stringify({
      goal: String(userGoal || '').slice(0, 600),
      message: String(userMessage || '').slice(0, 1800),
      focus,
      profile: {
        trainingDays: context.trainingDays,
        badmintonDays: context.badmintonDays,
        badmintonMinutes: context.badmintonMinutes,
        badmintonIntensity: context.badmintonIntensity,
        equipment: context.equipment,
        partnerAvailable: context.partnerAvailable,
        experience: context.experience,
        targetRegions: context.targetRegions,
        stiffnessRegions: context.stiffnessRegions,
        sorenessRegions: context.sorenessRegions,
        sorenessImpact: context.sorenessImpact,
        recoveryState: context.recoveryState,
        healthStatus: context.healthStatus,
        healthNotes: context.healthNotes.slice(0, 400),
        recoveryNotes: context.recoveryNotes.slice(0, 400),
        competitionDate: context.competitionDate,
        weeklyExerciseIds: context.weeklyExerciseIds,
        dailyRequiredWarmup: context.dailyRequiredWarmup,
        dailyRequiredExerciseIds: eligibleRequired,
      },
      recentSummary: summaryPayload,
      previousSessions: compactPreviousSessions(previousSessions, chunkDates),
    })}

【專業排課約束】
1. 目標導向排課、基準課表與單日即時微調分離（非常重要）：
   - 學員勾選的可訓練日（isTrainingDay=true 且 suggestedSessionType="training"）皆為達成訓練目標（goal、focus、targetRegions）的正式訓練機會，**切勿無故將訓練日改為 sessionType="rest"**；僅非訓練日（warmupMode="none"）、比賽日／賽前一日（competitionDaysAway 為 0 或 1）或明確受限／急性症狀日（warmupMode="rest_recommended"）才安排 rest。
   - **基準課表 vs 單日即時微調原則（Baseline Plan vs Daily Auto-Regulation）**：本段 1–28 天課表是學員達成中長期目標的「目標基準課表」。即使 recentSummary 顯示近期曾有疲勞、睡不好或高球量，**切勿因此將未來週次（特別是第 2–4 週）整週改成休息或純恢復週**；若學員在特定某天臨時感到異常疲累，會在「今天 → 今日狀態（Daily Readiness）」即時微調該日負荷。若 profile.recoveryState="reduce"，請略降組數或保留較多餘力，仍維持訓練節奏。
   - 球場負荷聰明銜接：遇到球日（isCourtDay=true）或高強度球日前一天時，**不要把該日取消成休息**，改以上肢推拉、肩胛／旋轉肌穩定、核心抗旋轉或輕量控制型步法／活動度為主，保護下肢對球場的彈性同時持續推進目標；避免連續兩天高負荷重訓同一肌群。
2. 全面照顧羽球動力鏈與 A/B 日分流原則：在整段期間均衡涵蓋蹲／分腿、髖鉸鏈、上肢推與拉、核心抗旋、步法協調與八區活動度。面對每週 3–5 個訓練日時，請以**肌群／動作模式分流與強度波動（undulation）**充分運用每個訓練日（例如交替安排 Day A 下肢膝主導／分腿蹲＋上肢拉、Day B 上肢推＋肩胛核心穩定、Day C 下肢髖鉸鏈＋步法協調），參考各候選動作的 parts 避免相鄰訓練日重複相同主力動作，同日也不堆疊兩個同性質主項。
   - 多選加強部位（targetRegions）的專業教練取捨：學員可自由複選多個想加強部位（包含胸、背、肩、手臂、核心、臀、股四頭、腿後側、內收肌、髖、小腿、踝、胸椎、爆發力、心肺耐力等）。**不需要也不應該把每個選項硬塞進同一週**，請綜合考量：① 近期訓練進度（recentSummary 與 previousSessions 中較久未練或偏弱的項目優先）、② 體態與身體組成數據（recentSummary.latestMetrics 如體重、體脂、左右肢體肌肉平衡）、③ 當前疲勞／緊繃／痠痛與比賽期程狀態，挑出本週最值得優先安排的核心部位，其餘項目可在多週課表中跨週輪替或暫緩；並在總結報告中簡要說明「本週優先安排了哪些部位、哪些部位因恢復／時間考量改採輪替或延後」。
   - 合理納入 weeklyExerciseIds（不為硬塞而超時或違規）。標記 favorite: true 的動作是學員在動作庫標星的常用動作，在符合專業教練的負荷、恢復與肌群平衡前提下可優先考慮納入，但仍以整體課表品質與安全為最優先。
3. 多週漸進節奏（Multi-week progression）：當總週數 > 1 或橫跨多週（目前第 ${chunkIndex + 1} / ${totalChunks} 週）時，跨週保留核心主項方便追蹤進步：第 1 週建立基礎動作模式與穩定劑量（若為保守防護模式則先以穩定與恢復為主），第 2–4 週依各日 suggestedSessionType 逐步推進為目標導向訓練並於安全時間上限內小幅進階組數、次數或動作變化；若有臨近比賽日（competitionDaysAway <= 7）則自然減量保鮮、降低下肢與跳躍疲勞。
4. 日內階段順序嚴格為：warmup → skill → strength → accessory → recovery → cooldown。
   - power / footwork / reaction 類動作的 phase 必須是 "skill"。
   - 每個 training 日的第一個 strength 動作**必須提供 preparation 準備組**（sets 1–2、value "4–6" 或短秒數、restSeconds 0–120、具體輕量暖身指令 instruction）。
   - 參考候選動作的 jumpContacts：額外 E 類跳躍單日總落地（jumpContacts × sets × 最大次數 × 雙側2）上限 24 次，且不與跳繩 I04 同日。
   - 預設採八段動態拉伸暖身（不以 bf_A01 取代暖身），若學員明確手選 bf_A01 或 bf_I01–I04 可依時間與負荷納入 accessory／恢復有氧槽位。
5. 時間控管與目標時長帶：請直接加總所選候選動作的 estMin（含雙側、組間休息與轉換；若增減組數或加上準備組請依比例估算）。除非 profile.recoveryState="reduce"，每個 sessionType="training" 訓練日**絕不可留空**，請輸出 ${mainCountHint} 項主訓練動作（strength / skill / accessory，依每日時長給 2–4 組）＋ 1–2 項 cooldown 拉伸，讓含鎖定暖身的總時長紮實落在 **${targetMin}–${targetMax} 分鐘**區間，且絕不超過每日上限 ${dailyTime} 分鐘；估時會對每個階段無條件進位，請預留約 2 分鐘安全緩衝，接近上限時微調組數或動作數。
6. 劑量限制：sets 1–5 整數；value 為數字或範圍如 "8–10"（reps/seconds/breaths 上限 120，minutes 上限 ${dailyTime}）；restSeconds 0–300 整數；preparation 的 value reps/breaths 上限 8、seconds 上限 30。
7. 精簡文字以加速完整輸出：每天提供非空 theme（當日重點，<= 15字），且 concept（與羽球動作的動力鏈連結）、coachAdvice（與球日銜接與當日體感提醒）、warmupNote（說明暖身與主項銜接）、cooldownNote（說明收尾安排或省略原因）各限 **1 句精簡短句（<= 45字 / 約 18 英文詞）**，具體、溫暖、無冗詞，確保 JSON 快速且完整收尾。
${reportInstructions}${correctionBlock}
【可用候選動作清單（ID 必須完全一致）】
starterDose 格式為 [sets, value, unit, restSeconds, perSide]；estMin 為該 starterDose 的單動作預估分鐘數；parts 為主要肌群／部位；jumpContacts 為單次動作落地次數（須計入單日上限 24 次）。
${candidateNotice}${JSON.stringify(candidatesJson)}

【輸出格式】
只輸出符合 JSON Schema 的純 JSON，不加程式碼圍欄。${lang === 'en' ? 'Write all human-facing text in warm, encouraging ENGLISH. Keep IDs and unit codes unchanged.' : '所有給使用者的文字請用溫暖、專業的繁體中文撰寫，ID 與 unit 代碼維持原值。'}`;
  };

  const noticeTemplate = (includedCount, totalEligible) => `已依目標部位、手選動作、前期課表與活動度需求保留 ${includedCount}/${totalEligible} 項候選動作；未列 ID 不可引用。\n`;
  const baseBytesWithoutNotice = utf8Bytes(assemblePrompt([], '')) - 2;
  const previousPlan = { schedule: previousSessions };
  const fullSelection = selectPromptCandidates(candidateEntries, {
    profile: context,
    previousPlan,
    baseBytes: baseBytesWithoutNotice,
    maxBytes: DEFAULT_MAX_PROMPT_BYTES,
  });
  if (!fullSelection.budgeted) {
    return assemblePrompt(fullSelection.candidates, '');
  }
  const maxNoticeBytes = utf8Bytes(noticeTemplate(candidateEntries.length, candidateEntries.length));
  const selection = selectPromptCandidates(candidateEntries, {
    profile: context,
    previousPlan,
    baseBytes: baseBytesWithoutNotice + maxNoticeBytes,
    maxBytes: DEFAULT_MAX_PROMPT_BYTES,
  });
  const notice = selection.budgeted ? noticeTemplate(selection.includedCount, selection.totalEligible) : '';
  return assemblePrompt(selection.candidates, notice);
}

function normalizePhaseOrder(routine, prescriptions) {
  const byId = new Map(prescriptions.map(dose => [dose.id, dose]));
  const indexed = routine.map((id, index) => ({
    id,
    index,
    phaseOrder: SESSION_PHASES.indexOf(byId.get(id)?.phase),
  }));
  indexed.sort((a, b) => a.phaseOrder - b.phaseOrder || a.index - b.index);
  const orderedRoutine = indexed.map(item => item.id);
  const orderedPrescriptions = orderedRoutine.map(id => byId.get(id));
  return { routine: orderedRoutine, prescriptions: orderedPrescriptions };
}

const VALID_DOSE_UNITS = new Set(['reps', 'seconds', 'minutes', 'breaths']);
const VALID_PREP_UNITS = new Set(['reps', 'seconds', 'breaths']);
const DISALLOWED_RECOVERY_CATEGORIES = new Set(['lower', 'upper', 'power', 'footwork', 'reaction']);
const SKILL_CATEGORIES = new Set(['power', 'footwork', 'reaction']);

function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function normalizeDoseValue(rawValue, unit, maxLimit, fallback = '8') {
  const text = String(rawValue ?? '').trim();
  const match = text.match(/(\d+)(?:\s*[–-]\s*(\d+))?/);
  if (!match) {
    const fb = Number(String(fallback).split(/[–-]/)[0]) || 8;
    return String(Math.max(1, Math.min(maxLimit, Math.round(fb))));
  }
  const first = Math.max(1, Math.min(maxLimit, Number(match[1])));
  if (!match[2]) return String(first);
  const second = Math.max(1, Math.min(maxLimit, Number(match[2])));
  const lo = Math.min(first, second);
  const hi = Math.max(first, second);
  return lo === hi ? String(lo) : `${lo}–${hi}`;
}

function defaultPreparation(perSide, lang) {
  return {
    sets: 1,
    value: '5',
    unit: 'reps',
    restSeconds: 30,
    perSide: !!perSide,
    instruction: lang === 'en'
      ? '1 light controlled warm-up set focusing on alignment and steady tempo.'
      : '先做 1 組輕量可控熱身組，確認關節對齊與動作節奏。',
  };
}

function normalizePreparation(rawPrep, perSideFallback, lang) {
  if (!rawPrep || typeof rawPrep !== 'object') return defaultPreparation(perSideFallback, lang);
  const unit = VALID_PREP_UNITS.has(rawPrep.unit) ? rawPrep.unit : 'reps';
  const maxVal = unit === 'seconds' ? 30 : 8;
  const sets = clampInt(rawPrep.sets, 1, 2, 1);
  const value = normalizeDoseValue(rawPrep.value, unit, maxVal, unit === 'seconds' ? '15' : '5');
  const restSeconds = clampInt(rawPrep.restSeconds, 0, 120, 30);
  const perSide = typeof rawPrep.perSide === 'boolean' ? rawPrep.perSide : !!perSideFallback;
  const instruction = typeof rawPrep.instruction === 'string' && rawPrep.instruction.trim()
    ? rawPrep.instruction.trim().slice(0, 400)
    : defaultPreparation(perSide, lang).instruction;
  return { sets, value, unit, restSeconds, perSide, instruction };
}

function isRecoveryAllowedExercise(id, exercise) {
  if (!exercise) return false;
  if (id === 'bf_A01') return false;
  if (DISALLOWED_RECOVERY_CATEGORIES.has(exercise.category)) return false;
  if (exercise.category === 'conditioning' && exercise.catalogCode !== 'I01') return false;
  return true;
}

function computeJumpContacts(prescriptions, eligible) {
  let contacts = 0;
  for (const dose of prescriptions) {
    const ex = eligible[dose.id];
    if (ex?.jumpContacts && dose.unit === 'reps') {
      const maximum = Math.max(...String(dose.value).split(/[–-]/).map(Number));
      contacts += ex.jumpContacts * dose.sets * maximum * (dose.perSide ? 2 : 1);
    }
  }
  return contacts;
}

function buildRestDay(date, policy, aiDay, lang) {
  return {
    date,
    week: policy.week,
    day: policy.day,
    name: typeof aiDay?.name === 'string' && aiDay.name.trim()
      ? aiDay.name.trim().slice(0, 120)
      : (lang === 'en' ? `Rest Day ${policy.day}` : `休息日 ${policy.day}`),
    theme: typeof aiDay?.theme === 'string' && aiDay.theme.trim()
      ? aiDay.theme.trim().slice(0, 200)
      : (lang === 'en' ? 'Active recovery & rest' : '主動休息與恢復'),
    concept: typeof aiDay?.concept === 'string' ? aiDay.concept.trim().slice(0, 1200) : '',
    coachAdvice: typeof aiDay?.coachAdvice === 'string' ? aiDay.coachAdvice.trim().slice(0, 1200) : '',
    sessionType: 'rest',
    warmupNote: typeof aiDay?.warmupNote === 'string' && aiDay.warmupNote.trim()
      ? aiDay.warmupNote.trim().slice(0, 1200)
      : (lang === 'en' ? 'Rest day — no warm-up needed.' : '今日為休息日，不需額外暖身。'),
    cooldownNote: typeof aiDay?.cooldownNote === 'string' && aiDay.cooldownNote.trim()
      ? aiDay.cooldownNote.trim().slice(0, 1200)
      : (lang === 'en' ? 'Rest day — focus on sleep and hydration.' : '今日為休息日，以睡眠與補水恢復為主。'),
    routine: [],
    prescriptions: [],
  };
}

function sanitizeReferenceFallback(date, policy, eligible, dailyTime, lang) {
  if (policy._referenceSession) {
    try {
      return sanitizePeriodSession(
        { ...policy._referenceSession, date, week: policy.week, day: policy.day },
        { exercises: eligible, dailyTime },
      );
    } catch { /* fall through to rest day */ }
  }
  return sanitizePeriodSession(buildRestDay(date, policy, null, lang), { exercises: eligible, dailyTime });
}

function buildDefaultExerciseDose(id, exercise, { sessionType = 'training', dailyTime = 30, rawDose = null, lang = 'zh' } = {}) {
  const starter = exercise.prescription || prescription(id, exercise.type, 1, exercise);
  let phase = rawDose && SESSION_PHASES.includes(rawDose.phase)
    ? rawDose.phase
    : exercisePhase({ sessionType }, id, exercise);
  if (SKILL_CATEGORIES.has(exercise.category)) phase = 'skill';
  if (id === 'bf_A01' && ['warmup', 'recovery'].includes(phase)) phase = 'accessory';
  const unit = rawDose && VALID_DOSE_UNITS.has(rawDose.unit)
    ? rawDose.unit
    : (VALID_DOSE_UNITS.has(starter?.unit) ? starter.unit : 'reps');
  const maxVal = unit === 'minutes' ? dailyTime : 120;
  const sets = clampInt(rawDose?.sets, 1, 5, clampInt(starter?.sets, 1, 5, 2));
  const value = normalizeDoseValue(rawDose?.value ?? starter?.value ?? '8', unit, maxVal, String(starter?.value ?? '8'));
  const restSeconds = clampInt(rawDose?.restSeconds, 0, 300, clampInt(starter?.restSeconds, 0, 300, phase === 'cooldown' ? 15 : 45));
  const perSide = typeof rawDose?.perSide === 'boolean' ? rawDose.perSide : !!starter?.perSide;
  const dose = { id, sets, value, unit, restSeconds, perSide, phase };
  if (rawDose?.preparation !== undefined && ['strength', 'accessory'].includes(phase)) {
    dose.preparation = normalizePreparation(rawDose.preparation, perSide, lang);
  }
  return dose;
}

function populateFallbackMainExercises({
  existingExtras,
  policy,
  eligible,
  dailyTime,
  lang,
  isLockedWarmup,
  requiredSet,
  maxExtras,
  buildSession,
}) {
  const { targetMin, targetMax } = trainingDurationTargets(dailyTime, eligible);
  const desiredMainCount = dailyTime >= 40 ? 5 : dailyTime >= 35 ? 4 : dailyTime >= 25 ? 3 : 2;

  const canAcceptDose = (list, dose) => {
    if (list.length >= maxExtras) return false;
    if (list.some(item => item.id === dose.id)) return false;
    if (isLockedWarmup && LOCKED_WARMUP_SET.has(dose.id)) return false;
    if (!Object.hasOwn(eligible, dose.id)) return false;
    const trial = [...list, dose];
    const hasJumps = trial.some(item => eligible[item.id]?.jumpContacts && item.unit === 'reps');
    if (hasJumps && trial.some(item => eligible[item.id]?.catalogCode === 'I04')) return false;
    if (computeJumpContacts(trial, eligible) > 24) return false;
    return estimateSessionMinutes(buildSession('training', trial), eligible) <= dailyTime;
  };

  const tryAddDose = (list, rawDose) => {
    for (let sets = rawDose.sets; sets >= 1; sets -= 1) {
      const candidateDose = sets === rawDose.sets ? rawDose : { ...rawDose, sets };
      if (canAcceptDose(list, candidateDose)) {
        list.push(candidateDose);
        return true;
      }
    }
    return false;
  };

  const fillList = baseList => {
    const extras = baseList.map(dose => (dose.preparation
      ? { ...dose, preparation: { ...dose.preparation } }
      : { ...dose }));
    const countMain = () => extras.filter(dose => MAIN_TRAINING_PHASES.has(dose.phase)).length;

    // 1) Adopt eligible non-warmup main exercises from policy._referenceSession if available.
    const refPrescriptions = Array.isArray(policy._referenceSession?.prescriptions)
      ? policy._referenceSession.prescriptions
      : [];
    for (const rawDose of refPrescriptions) {
      if (!rawDose || typeof rawDose.id !== 'string' || !Object.hasOwn(eligible, rawDose.id)) continue;
      if (LOCKED_WARMUP_SET.has(rawDose.id)) continue;
      const ex = eligible[rawDose.id];
      if (ex.active === false || ex.deleted) continue;
      const normalized = buildDefaultExerciseDose(rawDose.id, ex, { sessionType: 'training', dailyTime, rawDose, lang });
      if (!MAIN_TRAINING_PHASES.has(normalized.phase)) continue;
      tryAddDose(extras, normalized);
    }

    // 2) Deterministically select balanced eligible main exercises if still empty or underfilled.
    if (countMain() < desiredMainCount) {
      const buckets = { lower: [], upper: [], core: [], skill: [], other: [] };
      const sortedEntries = Object.entries(eligible)
        .filter(([id, ex]) => ex && ex.active !== false && !ex.deleted && !LOCKED_WARMUP_SET.has(id) && id !== 'bf_A01')
        .sort(([idA, exA], [idB, exB]) => (
          Number(!!exA.advanced) - Number(!!exB.advanced)
          || Number((exA.jumpContacts || 0) > 0) - Number((exB.jumpContacts || 0) > 0)
          || Number(!!exB.priority) - Number(!!exA.priority)
          || idA.localeCompare(idB)
        ));

      for (const [id, ex] of sortedEntries) {
        let phase = exercisePhase({ sessionType: 'training' }, id, ex);
        if (SKILL_CATEGORIES.has(ex.category)) phase = 'skill';
        if (!MAIN_TRAINING_PHASES.has(phase)) continue;
        if (ex.category === 'lower' || ex.type === 'lower') buckets.lower.push(id);
        else if (ex.category === 'upper' || ex.type === 'upper_push' || ex.type === 'upper_pull') buckets.upper.push(id);
        else if (ex.category === 'core' || ex.type === 'core') buckets.core.push(id);
        else if (SKILL_CATEGORIES.has(ex.category) || phase === 'skill') buckets.skill.push(id);
        else buckets.other.push(id);
      }

      const dayOffset = Math.max(0, (Number(policy.day) || 1) - 1);
      const rotate = arr => (arr.length > 1 ? [...arr.slice(dayOffset % arr.length), ...arr.slice(0, dayOffset % arr.length)] : arr);
      const rotated = {
        lower: rotate(buckets.lower),
        upper: rotate(buckets.upper),
        core: rotate(buckets.core),
        skill: rotate(buckets.skill),
        other: rotate(buckets.other),
      };
      const cursors = { lower: 0, upper: 0, core: 0, skill: 0, other: 0 };
      const pickNextFrom = key => {
        const list = rotated[key];
        while (cursors[key] < list.length) {
          const id = list[cursors[key]];
          cursors[key] += 1;
          if (!extras.some(item => item.id === id)) return id;
        }
        return null;
      };

      const order = policy.isCourtDay
        ? ['upper', 'core', 'lower', 'skill', 'upper', 'core', 'other']
        : ['lower', 'upper', 'core', 'lower', 'upper', 'skill', 'core', 'other'];

      for (const bucketKey of order) {
        if (countMain() >= desiredMainCount) break;
        if (countMain() >= 2 && estimateSessionMinutes(buildSession('training', extras), eligible) >= targetMax) break;
        const nextId = pickNextFrom(bucketKey);
        if (!nextId) continue;
        const dose = buildDefaultExerciseDose(nextId, eligible[nextId], { sessionType: 'training', dailyTime, lang });
        tryAddDose(extras, dose);
      }

      if (countMain() < desiredMainCount) {
        for (const bucketKey of ['lower', 'upper', 'core', 'skill', 'other']) {
          let nextId = pickNextFrom(bucketKey);
          while (nextId && countMain() < desiredMainCount) {
            if (countMain() >= 2 && estimateSessionMinutes(buildSession('training', extras), eligible) >= targetMax) break;
            const dose = buildDefaultExerciseDose(nextId, eligible[nextId], { sessionType: 'training', dailyTime, lang });
            tryAddDose(extras, dose);
            nextId = pickNextFrom(bucketKey);
          }
        }
      }
    }

    // 3) On >= 35 min days, modestly add 1 set (up to 3) on non-jump main moves if still below targetMin.
    if (dailyTime >= 35 && countMain() > 0 && estimateSessionMinutes(buildSession('training', extras), eligible) < targetMin) {
      for (const dose of extras) {
        if (estimateSessionMinutes(buildSession('training', extras), eligible) >= targetMin) break;
        if (!['strength', 'accessory'].includes(dose.phase) || dose.sets >= 3) continue;
        if (eligible[dose.id]?.jumpContacts) continue;
        const prevSets = dose.sets;
        dose.sets = prevSets + 1;
        if (estimateSessionMinutes(buildSession('training', extras), eligible) > targetMax) {
          dose.sets = prevSets;
        }
      }
    }

    // 4) Optionally add 1 cooldown stretch if room on >= 25 min training days.
    if (countMain() > 0 && dailyTime >= 25 && !extras.some(dose => dose.phase === 'cooldown') && extras.length < maxExtras) {
      const refCooldown = refPrescriptions.find(
        dose => dose && dose.phase === 'cooldown' && Object.hasOwn(eligible, dose.id) && !LOCKED_WARMUP_SET.has(dose.id) && !extras.some(item => item.id === dose.id),
      );
      const cooldownId = refCooldown?.id || Object.keys(eligible).find(
        id => !LOCKED_WARMUP_SET.has(id)
          && !extras.some(item => item.id === id)
          && eligible[id]?.active !== false
          && !eligible[id]?.deleted
          && eligible[id]?.category === 'recovery',
      );
      if (cooldownId) {
        const cooldownDose = buildDefaultExerciseDose(cooldownId, eligible[cooldownId], {
          sessionType: 'training',
          dailyTime,
          rawDose: refCooldown || null,
          lang,
        });
        cooldownDose.phase = 'cooldown';
        tryAddDose(extras, cooldownDose);
      }
    }

    return extras;
  };

  let populated = fillList(existingExtras);
  if (!populated.some(dose => MAIN_TRAINING_PHASES.has(dose.phase))) {
    const trimmed = existingExtras.filter(dose => requiredSet.has(dose.id) || !['cooldown', 'recovery'].includes(dose.phase));
    if (trimmed.length < existingExtras.length) {
      populated = fillList(trimmed);
    }
  }
  return populated;
}

/**
 * Deterministically repair minor LLM output slips (formatting, missing preparation,
 * phase mislabels, ineligible/duplicate IDs, jump volume > 24, or mild duration overshoot)
 * while strictly enforcing every domain safety invariant via sanitizePeriodSession.
 */
function reconcileAIPeriodDay(aiDay, { date, policy, eligible, dailyTime, lang, dailyRequiredIds = [] }) {
  if (policy.warmupMode === 'none') {
    return sanitizePeriodSession(buildRestDay(date, policy, aiDay, lang), { exercises: eligible, dailyTime });
  }
  if (!aiDay || typeof aiDay !== 'object') {
    return sanitizeReferenceFallback(date, policy, eligible, dailyTime, lang);
  }

  let sessionType = SESSION_TYPES.includes(aiDay.sessionType)
    ? aiDay.sessionType
    : (SESSION_TYPES.includes(policy.suggestedSessionType) ? policy.suggestedSessionType : 'training');

  if (sessionType === 'rest') {
    return sanitizePeriodSession(buildRestDay(date, policy, aiDay, lang), { exercises: eligible, dailyTime });
  }

  const lockedWarmupSet = new Set(DAILY_WARMUP_IDS);
  const requiredSet = new Set(
    dailyRequiredIds.filter(id => Object.hasOwn(eligible, id)
      && !(policy.warmupMode === 'daily_warmup' && lockedWarmupSet.has(id))
      && (sessionType !== 'recovery' || isRecoveryAllowedExercise(id, eligible[id]))),
  );
  const rawRoutine = Array.isArray(aiDay.routine) ? aiDay.routine : [];
  const rawPrescriptions = Array.isArray(aiDay.prescriptions) ? aiDay.prescriptions : [];
  const rawDoseById = new Map();
  for (const dose of rawPrescriptions) {
    if (dose && typeof dose.id === 'string' && !rawDoseById.has(dose.id)) rawDoseById.set(dose.id, dose);
  }

  // Filter routine to unique eligible exercises, excluding locked duplicates on daily_warmup days.
  const seen = new Set();
  const filteredIds = [];
  for (const id of [...rawRoutine, ...requiredSet]) {
    if (typeof id !== 'string' || seen.has(id) || !Object.hasOwn(eligible, id)) continue;
    if (policy.warmupMode === 'daily_warmup' && lockedWarmupSet.has(id)) continue;
    const ex = eligible[id];
    if (sessionType === 'recovery' && !isRecoveryAllowedExercise(id, ex)) continue;
    seen.add(id);
    filteredIds.push(id);
  }

  // Normalize each non-locked prescription strictly within domain bounds.
  let extraPrescriptions = filteredIds.map(id => {
    const ex = eligible[id];
    const rawDose = rawDoseById.get(id);
    const starter = ex.prescription || prescription(id, ex.type, 1, ex);

    let phase = rawDose && SESSION_PHASES.includes(rawDose.phase)
      ? rawDose.phase
      : exercisePhase({ sessionType }, id, ex);

    if (SKILL_CATEGORIES.has(ex.category)) phase = 'skill';
    if (id === 'bf_A01' && ['warmup', 'recovery'].includes(phase)) phase = 'accessory';
    if (sessionType === 'recovery') {
      if (policy.warmupMode === 'daily_warmup') {
        phase = phase === 'cooldown' ? 'cooldown' : 'recovery';
      } else if (!['warmup', 'recovery', 'cooldown'].includes(phase)) {
        phase = 'recovery';
      }
    }

    const unit = rawDose && VALID_DOSE_UNITS.has(rawDose.unit)
      ? rawDose.unit
      : (VALID_DOSE_UNITS.has(starter.unit) ? starter.unit : 'reps');
    const maxVal = unit === 'minutes' ? dailyTime : 120;
    const sets = clampInt(rawDose?.sets, 1, 5, clampInt(starter.sets, 1, 5, 2));
    const value = normalizeDoseValue(rawDose?.value ?? starter.value, unit, maxVal, String(starter.value ?? '8'));
    const restSeconds = clampInt(rawDose?.restSeconds, 0, 300, clampInt(starter.restSeconds, 0, 300, 45));
    const perSide = typeof rawDose?.perSide === 'boolean' ? rawDose.perSide : !!starter.perSide;

    const normalized = { id, sets, value, unit, restSeconds, perSide, phase };
    if (rawDose?.preparation !== undefined && ['strength', 'accessory'].includes(phase)) {
      normalized.preparation = normalizePreparation(rawDose.preparation, perSide, lang);
    }
    return normalized;
  });

  // Enforce jump volume <= 24 and no jump + jump-rope (I04) conflict.
  const hasJumpContacts = extraPrescriptions.some(dose => eligible[dose.id]?.jumpContacts && dose.unit === 'reps');
  if (hasJumpContacts) {
    extraPrescriptions = extraPrescriptions.filter(dose => eligible[dose.id]?.catalogCode !== 'I04');
  }
  let guard = 0;
  while (computeJumpContacts(extraPrescriptions, eligible) > 24 && guard < 40) {
    guard += 1;
    const jumpIndex = extraPrescriptions.findLastIndex(dose => eligible[dose.id]?.jumpContacts && dose.unit === 'reps');
    if (jumpIndex < 0) break;
    const target = extraPrescriptions[jumpIndex];
    const maxVal = Math.max(...String(target.value).split(/[–-]/).map(Number));
    if (target.sets > 1) {
      target.sets -= 1;
    } else if (maxVal > 4) {
      target.value = String(Math.max(4, Math.floor(maxVal / 2)));
    } else {
      extraPrescriptions.splice(jumpIndex, 1);
    }
  }

  // Build locked prefix on daily_warmup days, or ensure warmup on custom training days.
  const isLockedWarmup = policy.warmupMode === 'daily_warmup';
  const buildSession = (type, extras) => {
    let locked = [];
    if (isLockedWarmup && type !== 'rest') {
      locked = dailyWarmupPrescriptions(type === 'recovery' ? 'recovery' : 'warmup');
    }
    const clonedExtras = extras.map(dose => (dose.preparation
      ? { ...dose, preparation: { ...dose.preparation } }
      : { ...dose }));
    const orderedExtras = normalizePhaseOrder(clonedExtras.map(d => d.id), clonedExtras).prescriptions;
    // Keep locked 8-item dynamic warm-up pinned at indices 0..7.
    const combinedPrescriptions = isLockedWarmup
      ? [...locked, ...orderedExtras]
      : normalizePhaseOrder(orderedExtras.map(d => d.id), orderedExtras).prescriptions;

    // Ensure first strength exercise has a valid preparation set.
    if (type === 'training') {
      const firstStrength = combinedPrescriptions.find(dose => dose.phase === 'strength');
      if (firstStrength && !firstStrength.preparation) {
        firstStrength.preparation = defaultPreparation(firstStrength.perSide, lang);
      }
    }

    return {
      date,
      week: policy.week,
      day: policy.day,
      name: typeof aiDay.name === 'string' && aiDay.name.trim()
        ? aiDay.name.trim().slice(0, 120)
        : (lang === 'en' ? `Day ${policy.day}` : `第 ${policy.day} 天`),
      theme: typeof aiDay.theme === 'string' ? aiDay.theme.trim().slice(0, 200) : '',
      concept: typeof aiDay.concept === 'string' ? aiDay.concept.trim().slice(0, 1200) : '',
      coachAdvice: typeof aiDay.coachAdvice === 'string' ? aiDay.coachAdvice.trim().slice(0, 1200) : '',
      sessionType: type,
      warmupNote: typeof aiDay.warmupNote === 'string' && aiDay.warmupNote.trim()
        ? aiDay.warmupNote.trim().slice(0, 1200)
        : (lang === 'en' ? 'Begin with the 8-movement dynamic warm-up flow.' : '以標準八段動態暖身循序啟動關節與核心。'),
      cooldownNote: typeof aiDay.cooldownNote === 'string' && aiDay.cooldownNote.trim()
        ? aiDay.cooldownNote.trim().slice(0, 1200)
        : (lang === 'en' ? 'Finish with relaxed breathing and gentle mobility.' : '訓練後配合緩慢呼吸與放鬆收尾。'),
      routine: combinedPrescriptions.map(dose => dose.id),
      prescriptions: combinedPrescriptions,
    };
  };

  // On custom training days, guarantee at least 1 warmup-phase exercise.
  if (!isLockedWarmup && sessionType === 'training' && !extraPrescriptions.some(dose => dose.phase === 'warmup')) {
    const fallbackWarmupId = Object.keys(eligible).find(
      id => !extraPrescriptions.some(d => d.id === id)
        && id !== 'bf_A01'
        && ['warmup', 'recovery'].includes(eligible[id]?.category),
    );
    if (fallbackWarmupId) {
      const ex = eligible[fallbackWarmupId];
      const starter = ex.prescription || { sets: 1, value: '6', unit: 'reps', restSeconds: 0, perSide: false };
      extraPrescriptions.unshift({
        id: fallbackWarmupId,
        sets: 1,
        value: normalizeDoseValue(starter.value, VALID_DOSE_UNITS.has(starter.unit) ? starter.unit : 'reps', 60, '6'),
        unit: VALID_DOSE_UNITS.has(starter.unit) ? starter.unit : 'reps',
        restSeconds: 0,
        perSide: !!starter.perSide,
        phase: 'warmup',
      });
    }
  }

  // Enforce MAX_DAY_EXERCISES cap before duration fitting.
  const maxExtras = isLockedWarmup ? MAX_DAY_EXERCISES - DAILY_WARMUP_IDS.length : MAX_DAY_EXERCISES;
  const trimPriority = ['cooldown', 'accessory', 'skill', 'recovery', 'strength', 'warmup'];
  const dropOneExtra = list => {
    // Always trim non-required exercises before ever touching user-pinned daily must-haves.
    for (const protectRequired of [true, false]) {
      for (const phase of trimPriority) {
        for (let i = list.length - 1; i >= 0; i -= 1) {
          if (list[i].phase === phase && (!protectRequired || !requiredSet.has(list[i].id))) {
            list.splice(i, 1);
            return true;
          }
        }
      }
    }
    if (list.length) {
      list.pop();
      return true;
    }
    return false;
  };

  while (extraPrescriptions.length > maxExtras) {
    if (!dropOneExtra(extraPrescriptions)) break;
  }

  // Progressively fit duration within dailyTime while preserving as much of AI's plan as possible.
  let candidate = buildSession(sessionType, extraPrescriptions);
  let fitGuard = 0;
  while (estimateSessionMinutes(candidate, eligible) > dailyTime && extraPrescriptions.length > 0 && fitGuard < 80) {
    fitGuard += 1;
    let adjusted = false;

    // Step 1: reduce long rest intervals on non-locked exercises (non-required first).
    const restTarget = extraPrescriptions.find(dose => !requiredSet.has(dose.id) && dose.restSeconds > 30)
      || extraPrescriptions.find(dose => dose.restSeconds > 30);
    if (restTarget) {
      restTarget.restSeconds = restTarget.restSeconds > 60 ? 60 : restTarget.restSeconds > 45 ? 45 : 30;
      adjusted = true;
    }

    // Step 2: reduce preparation sets from 2 -> 1.
    if (!adjusted) {
      const prepTarget = extraPrescriptions.find(dose => dose.preparation?.sets > 1);
      if (prepTarget) {
        prepTarget.preparation = { ...prepTarget.preparation, sets: 1 };
        adjusted = true;
      }
    }

    // Step 3: reduce extra sets on lowest-priority phases first (non-required first).
    if (!adjusted) {
      for (const protectRequired of [true, false]) {
        for (const phase of trimPriority) {
          const setTarget = [...extraPrescriptions].reverse().find(
            dose => dose.phase === phase && dose.sets > 1 && (!protectRequired || !requiredSet.has(dose.id)),
          );
          if (setTarget) {
            setTarget.sets -= 1;
            adjusted = true;
            break;
          }
        }
        if (adjusted) break;
      }
    }

    // Step 4: drop the lowest-priority non-locked exercise.
    if (!adjusted) {
      if (!dropOneExtra(extraPrescriptions)) break;
    }

    candidate = buildSession(sessionType, extraPrescriptions);
  }

  // Never silently collapse a training day with >= 5 min remaining into a 7-minute warm-up-only shell.
  if (
    sessionType === 'training'
    && !extraPrescriptions.some(dose => MAIN_TRAINING_PHASES.has(dose.phase))
    && policy.remainingMinutes >= 5
  ) {
    extraPrescriptions = populateFallbackMainExercises({
      existingExtras: extraPrescriptions,
      policy,
      eligible,
      dailyTime,
      lang,
      isLockedWarmup,
      requiredSet,
      maxExtras,
      buildSession,
    });
    candidate = buildSession(sessionType, extraPrescriptions);
  }

  // Only fall back to recovery if eligible has zero non-warmup training exercises or remainingMinutes < 5.
  if (
    isLockedWarmup
    && sessionType === 'training'
    && !extraPrescriptions.some(dose => MAIN_TRAINING_PHASES.has(dose.phase))
  ) {
    sessionType = 'recovery';
    const recoveryExtras = extraPrescriptions
      .filter(dose => isRecoveryAllowedExercise(dose.id, eligible[dose.id]))
      .map(dose => ({ ...dose, phase: dose.phase === 'cooldown' ? 'cooldown' : 'recovery' }));
    candidate = buildSession('recovery', recoveryExtras);
  }
  if (!isLockedWarmup && candidate.routine.length === 0) {
    return sanitizePeriodSession(buildRestDay(date, policy, aiDay, lang), { exercises: eligible, dailyTime });
  }

  try {
    if (isLockedWarmup && candidate.sessionType !== 'rest' && !isDailyWarmupComplete(candidate)) {
      throw new Error(`AI_DAILY_WARMUP_MISSING:${date}`);
    }
    return sanitizePeriodSession(candidate, { exercises: eligible, dailyTime });
  } catch {
    return sanitizeReferenceFallback(date, policy, eligible, dailyTime, lang);
  }
}

/**
 * Merge locked 8-item dynamic warm-up into AI chunk output and strictly validate
 * every session against domain rules, equipment/health eligibility, jump volume,
 * and duration limits. Protected dates are always restored verbatim.
 */
export function mergeAndValidateAIPeriodChunk(raw, {
  chunkDates = [],
  policies = [],
  exercises = {},
  context = {},
  dailyTime = 30,
  existingSessions = {},
  lockedBaseByDate = null,
  includeReport = false,
  lang = 'zh',
  reconcile = false,
} = {}) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.days)) {
    throw new Error('AI_INVALID_CHUNK_SHAPE');
  }
  const normalizedContext = normalizePlanningContext(context);
  const eligible = planningExercises(exercises, normalizedContext);
  const lockedWarmupSet = new Set(DAILY_WARMUP_IDS);
  const dailyRequiredIds = normalizedContext.dailyRequiredExerciseIds.filter(id => Object.hasOwn(eligible, id));
  const policyByDate = new Map(policies.map(item => [item.date, item]));
  const rawByDate = new Map();

  for (const day of raw.days) {
    if (!day || !isCalendarDate(day.date) || rawByDate.has(day.date)) {
      if (reconcile) {
        if (day && isCalendarDate(day.date) && !rawByDate.has(day.date)) rawByDate.set(day.date, day);
        continue;
      }
      throw new Error('AI_INVALID_CHUNK_DATES');
    }
    rawByDate.set(day.date, day);
  }

  const sessions = [];
  for (const date of chunkDates) {
    const policy = policyByDate.get(date);
    if (!policy) throw new Error('AI_INVALID_CHUNK_DATES');

    if (policy.protected) {
      if (lockedBaseByDate?.has(date)) {
        sessions.push(structuredClone(lockedBaseByDate.get(date)));
        continue;
      }
      if (!existingSessions[date]) throw new Error('PROTECTED_SESSION_MISSING');
      sessions.push(preservePeriodSession(existingSessions[date], { exercises }));
      continue;
    }

    const aiDay = rawByDate.get(date);
    if (reconcile) {
      sessions.push(reconcileAIPeriodDay(aiDay, {
        date,
        policy,
        eligible,
        dailyTime: Number(dailyTime),
        lang,
        dailyRequiredIds,
      }));
      continue;
    }

    if (!aiDay) throw new Error(`AI_MISSING_DATE:${date}`);

    if (!SESSION_TYPES.includes(aiDay.sessionType)) {
      throw new Error(`AI_INVALID_SESSION_TYPE:${date}`);
    }
    if (policy.warmupMode === 'none' && aiDay.sessionType !== 'rest') {
      throw new Error(`AI_NON_TRAINING_DAY:${date}`);
    }

    const rawRoutine = Array.isArray(aiDay.routine) ? aiDay.routine : [];
    const rawPrescriptions = Array.isArray(aiDay.prescriptions) ? aiDay.prescriptions : [];
    if (rawPrescriptions.some(dose => dose?.id === 'bf_A01' && ['warmup', 'recovery'].includes(dose.phase))) {
      throw new Error(`AI_AEROBIC_WARMUP:${date}`);
    }

    let sessionType = aiDay.sessionType;
    let routine = [...rawRoutine];
    let prescriptions = [...rawPrescriptions];

    if (policy.warmupMode === 'daily_warmup' && sessionType !== 'rest') {
      const warmupPhase = sessionType === 'recovery' ? 'recovery' : 'warmup';
      const lockedDoses = dailyWarmupPrescriptions(warmupPhase);
      const nonWarmupRoutine = routine.filter(id => !lockedWarmupSet.has(id));
      const nonWarmupPrescriptions = prescriptions
        .filter(dose => dose && !lockedWarmupSet.has(dose.id))
        .map(dose => (sessionType === 'recovery' && dose.phase === 'warmup' ? { ...dose, phase: 'recovery' } : dose));
      const orderedExtras = normalizePhaseOrder(nonWarmupRoutine, nonWarmupPrescriptions);
      routine = [...DAILY_WARMUP_IDS, ...orderedExtras.routine];
      prescriptions = [...lockedDoses, ...orderedExtras.prescriptions];
    } else if (sessionType === 'rest') {
      routine = [];
      prescriptions = [];
    } else if (policy.warmupMode === 'rest_recommended' && sessionType === 'recovery' && routine.length === 0) {
      sessionType = 'rest';
      routine = [];
      prescriptions = [];
    } else {
      const ordered = normalizePhaseOrder(routine, prescriptions);
      routine = ordered.routine;
      prescriptions = ordered.prescriptions;
    }

    const candidateSession = {
      date,
      week: policy.week,
      day: policy.day,
      name: typeof aiDay.name === 'string' && aiDay.name.trim()
        ? aiDay.name.trim().slice(0, 120)
        : (lang === 'en' ? `Day ${policy.day}` : `第 ${policy.day} 天`),
      theme: typeof aiDay.theme === 'string' ? aiDay.theme.trim().slice(0, 200) : '',
      concept: typeof aiDay.concept === 'string' ? aiDay.concept.trim().slice(0, 1200) : '',
      coachAdvice: typeof aiDay.coachAdvice === 'string' ? aiDay.coachAdvice.trim().slice(0, 1200) : '',
      sessionType,
      warmupNote: typeof aiDay.warmupNote === 'string' && aiDay.warmupNote.trim()
        ? aiDay.warmupNote.trim().slice(0, 1200)
        : (sessionType === 'rest'
          ? (lang === 'en' ? 'Rest day — no warm-up needed.' : '今日為休息日，不需額外暖身。')
          : (policy.warmupMode === 'daily_warmup'
            ? (lang === 'en' ? 'Begin with the 8-movement dynamic warm-up flow.' : '以標準八段動態暖身循序啟動關節與核心。')
            : (lang === 'en' ? 'Begin with a focused warm-up tailored to today’s movements.' : '先以符合今日主項的專屬暖身循序啟動關節與核心。'))),
      cooldownNote: typeof aiDay.cooldownNote === 'string' && aiDay.cooldownNote.trim()
        ? aiDay.cooldownNote.trim().slice(0, 1200)
        : (sessionType === 'rest'
          ? (lang === 'en' ? 'Rest day — focus on sleep and hydration.' : '今日為休息日，以睡眠與補水恢復為主。')
          : (lang === 'en' ? 'Finish with relaxed breathing and gentle mobility.' : '訓練後配合緩慢呼吸與放鬆收尾。')),
      routine,
      prescriptions,
    };

    // Enforce locked 8-item warm-up presence on daily_warmup active days
    if (policy.warmupMode === 'daily_warmup' && candidateSession.sessionType !== 'rest' && !isDailyWarmupComplete(candidateSession)) {
      throw new Error(`AI_DAILY_WARMUP_MISSING:${date}`);
    }

    // Enforce at least 1 real main training exercise on every training day (never warm-up/cooldown only)
    if (
      candidateSession.sessionType === 'training'
      && !candidateSession.prescriptions.some(dose => dose && MAIN_TRAINING_PHASES.has(dose.phase))
    ) {
      throw new Error(`AI_TRAINING_MAIN_MISSING:${date}`);
    }

    // Enforce user-pinned daily must-have exercises on training days (strict attempt triggers targeted retry)
    if (candidateSession.sessionType === 'training' && dailyRequiredIds.length) {
      const missingRequired = dailyRequiredIds.filter(
        id => !(policy.warmupMode === 'daily_warmup' && lockedWarmupSet.has(id)) && !candidateSession.routine.includes(id),
      );
      if (missingRequired.length) {
        throw new Error(`AI_DAILY_REQUIRED_MISSING:${date}:${missingRequired.join(',')}`);
      }
    }

    // Validate strictly against eligible exercises (equipment, experience, partner, health)
    try {
      const sanitized = sanitizePeriodSession(candidateSession, { exercises: eligible, dailyTime: Number(dailyTime) });
      sessions.push(sanitized);
    } catch (error) {
      const estimated = estimateSessionMinutes(candidateSession, eligible);
      const detail = error.message === 'AI_SESSION_TOO_LONG'
        ? `AI_SESSION_TOO_LONG:${date}:${estimated}m>${dailyTime}m`
        : `${error.message}:${date}`;
      throw new Error(detail);
    }
  }

  const report = includeReport ? normalizeCoachReport(raw.report, lang) : null;
  return { sessions, report };
}

export function normalizeCoachReport(rawReport, lang = 'zh') {
  if (!rawReport || typeof rawReport !== 'object') return null;
  const reviewAndPraise = typeof rawReport.reviewAndPraise === 'string' ? rawReport.reviewAndPraise.trim().slice(0, 1100) : '';
  const reminders = Array.isArray(rawReport.reminders)
    ? rawReport.reminders.filter(item => typeof item === 'string' && item.trim()).map(item => item.trim().slice(0, 220)).slice(0, 5)
    : [];
  const planOverview = typeof rawReport.planOverview === 'string' ? rawReport.planOverview.trim().slice(0, 1100) : '';
  const checkpoints = typeof rawReport.checkpoints === 'string' ? rawReport.checkpoints.trim().slice(0, 700) : '';
  if (!reviewAndPraise && !reminders.length && !planOverview && !checkpoints) return null;
  return {
    lang: lang === 'en' ? 'en' : 'zh',
    reviewAndPraise,
    reminders,
    planOverview,
    checkpoints,
  };
}

/**
 * Serialize structured coach report into clean Markdown <= 3,800 chars
 * so it stores cleanly inside existing Firestore planningPeriods.conclusion (<= 4,000).
 */
export function formatCoachReportMarkdown(report, lang = 'zh') {
  if (!report) return '';
  const headings = REPORT_HEADINGS[lang === 'en' ? 'en' : 'zh'];
  const sections = [];
  if (report.reviewAndPraise) sections.push(`### ${headings.reviewAndPraise}\n${report.reviewAndPraise}`);
  if (report.reminders?.length) {
    sections.push(`### ${headings.reminders}\n${report.reminders.map(item => `- ${item}`).join('\n')}`);
  }
  if (report.planOverview) sections.push(`### ${headings.planOverview}\n${report.planOverview}`);
  if (report.checkpoints) sections.push(`### ${headings.checkpoints}\n${report.checkpoints}`);
  const combined = sections.join('\n\n').trim();
  return combined.length <= MAX_CONCLUSION_CHARS
    ? combined
    : `${combined.slice(0, MAX_CONCLUSION_CHARS - 1).trimEnd()}…`;
}

/**
 * Parse a saved AI coach report back out of conclusion Markdown so saved period
 * overviews can render the same structured coach report cards.
 */
export function parseCoachReportMarkdown(conclusion = '') {
  if (typeof conclusion !== 'string' || !conclusion.includes('### ')) return null;
  const allHeadings = [
    ...Object.entries(REPORT_HEADINGS.zh),
    ...Object.entries(REPORT_HEADINGS.en),
  ];
  const result = { reviewAndPraise: '', reminders: [], planOverview: '', checkpoints: '' };
  const parts = conclusion.split(/^### /m).slice(1);
  let matched = 0;

  for (const part of parts) {
    const newline = part.indexOf('\n');
    if (newline < 0) continue;
    const heading = part.slice(0, newline).trim();
    const body = part.slice(newline + 1).trim();
    const entry = allHeadings.find(([, label]) => label === heading);
    if (!entry) continue;
    matched += 1;
    const [key] = entry;
    if (key === 'reminders') {
      result.reminders = body
        .split('\n')
        .map(line => line.replace(/^[-*•]\s*/, '').trim())
        .filter(Boolean);
    } else {
      result[key] = body;
    }
  }
  return matched >= 2 ? result : null;
}

/**
 * Orchestrate multi-week 1–28 day AI plan generation using an injected chunk caller
 * (works identically with BYOK Gemini client, Member Cloud Function proxy, or unit-test mocks).
 */
export async function generateAIPeriodPlan({
  exercises = {},
  profile = {},
  range,
  today = localDate(),
  existingSessions = {},
  protectedDates = [],
  previousSessions = [],
  logs = [],
  progressByWeek = {},
  readiness = [],
  metrics = [],
  userGoal = '',
  userMessage = '',
  lang = 'zh',
  refineDates = [],
  baseSessions = [],
  baseCoachReport = null,
  callChunk,
  onProgress,
} = {}) {
  if (typeof callChunk !== 'function') throw new Error('AI_CALLER_REQUIRED');
  const cleanRange = normalizePlanningRange(range, today);
  const dates = enumeratePeriodDates(cleanRange);
  const context = normalizePlanningContext(profile?.context);
  const time = Number(profile?.time);
  if (!Number.isFinite(time) || time < 5 || time > 240) throw new Error('INVALID_PLANNING_TIME');
  const focus = ['balanced', 'strength', 'stability', 'coordination'].includes(profile?.focus) ? profile.focus : 'balanced';

  const existing = Array.isArray(existingSessions)
    ? Object.fromEntries(existingSessions.map(session => [session.date, session]))
    : existingSessions;
  const protectedSet = new Set(protectedDates);
  const preserved = dates
    .filter(date => protectedSet.has(date) && existing[date])
    .map(date => preservePeriodSession(existing[date], { exercises }));

  const selectiveActive = Array.isArray(refineDates) && refineDates.length > 0
    && Array.isArray(baseSessions) && baseSessions.length > 0;
  const refineSet = selectiveActive
    ? new Set(refineDates.filter(date => isCalendarDate(date)))
    : null;
  const baseByDate = selectiveActive
    ? new Map(baseSessions.filter(session => session && isCalendarDate(session.date)).map(session => [session.date, session]))
    : new Map();

  const effectiveProtectedSet = new Set(protectedSet);
  const effectiveExisting = { ...existing };
  const lockedBaseByDate = new Map();
  if (selectiveActive) {
    for (const date of dates) {
      if (!(protectedSet.has(date) && existing[date]) && !refineSet.has(date) && baseByDate.has(date)) {
        const baseSession = baseByDate.get(date);
        effectiveProtectedSet.add(date);
        effectiveExisting[date] = baseSession;
        lockedBaseByDate.set(date, baseSession);
      }
    }
  }
  const effectiveProtectedDates = [...effectiveProtectedSet];

  const unchanged = Object.values(Object.fromEntries(
    [...previousSessions, ...Object.values(existing)]
      .filter(session => isCalendarDate(session?.date) && (session.date < cleanRange.from || session.date > cleanRange.to))
      .map(session => [session.date, session]),
  ));

  const realHistory = [...unchanged, ...preserved];
  const recentSummary = summarizeRecentPerformance({
    today,
    logs,
    progressByWeek,
    readiness,
    sessions: realHistory,
    metrics,
    exercises,
    context,
  });

  // Pass locked untouched draft days into rollingHistory so Gemini maintains weekly balance around them,
  // without counting draft previews as completed history in recentSummary.
  const rollingHistory = [...realHistory, ...lockedBaseByDate.values()];

  const chunks = splitPeriodIntoChunks(dates);
  const lastEditableChunkIndex = chunks.reduce(
    (last, chunk, index) => (chunk.dates.some(date => !(effectiveProtectedSet.has(date) && effectiveExisting[date])) ? index : last),
    -1,
  );
  const sessions = [];
  const weeklySummaries = [];
  let coachReport = null;

  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index];
    const includeReport = index === lastEditableChunkIndex;

    const policies = resolveChunkDayPolicies(chunk.dates, {
      exercises,
      profile: { ...profile, context, focus },
      time,
      lang,
      today,
      protectedDates: effectiveProtectedDates,
      existingSessions: effectiveExisting,
      historySessions: rollingHistory,
      logs,
      progressByWeek,
      readiness,
      chunkIndex: index,
      totalChunks: chunks.length,
    });

    const editableCount = policies.filter(item => !item.protected).length;
    let validated = null;

    if (editableCount === 0) {
      validated = {
        sessions: chunk.dates.map(date => (
          lockedBaseByDate.has(date)
            ? structuredClone(lockedBaseByDate.get(date))
            : preservePeriodSession(effectiveExisting[date], { exercises })
        )),
        report: null,
      };
    } else {
      onProgress?.({
        chunkIndex: index,
        totalChunks: chunks.length,
        from: chunk.dates[0],
        to: chunk.dates.at(-1),
      });
      const TRANSIENT_OUTPUT_ERRORS = new Set(['AI_INVALID_JSON', 'AI_INCOMPLETE_RESULT', 'AI_EMPTY_RESPONSE']);
      let correctionHint = '';
      let lastRaw = null;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const prompt = buildAIPeriodChunkPrompt({
          chunkDates: chunk.dates,
          chunkIndex: index,
          totalChunks: chunks.length,
          policies,
          exercises,
          profile: { ...profile, context, focus },
          time,
          lang,
          today,
          range: cleanRange,
          userGoal,
          userMessage,
          recentSummary,
          previousSessions: rollingHistory,
          includeReport,
          correctionHint,
        });
        let raw;
        try {
          raw = await callChunk({
            prompt,
            includeReport,
            chunkIndex: index,
            totalChunks: chunks.length,
            from: chunk.dates[0],
            to: chunk.dates.at(-1),
          });
        } catch (error) {
          if (attempt === 0 && TRANSIENT_OUTPUT_ERRORS.has(error?.message)) {
            correctionHint = 'Previous response was incomplete or invalid JSON. Keep concept/coachAdvice/report concise so the entire JSON object completes cleanly.';
            continue;
          }
          if (attempt === 1 && lastRaw && TRANSIENT_OUTPUT_ERRORS.has(error?.message)) {
            validated = mergeAndValidateAIPeriodChunk(lastRaw, {
              chunkDates: chunk.dates,
              policies,
              exercises,
              context,
              dailyTime: time,
              existingSessions: effectiveExisting,
              lockedBaseByDate,
              includeReport,
              lang,
              reconcile: true,
            });
            break;
          }
          throw error;
        }
        if (raw && typeof raw === 'object' && Array.isArray(raw.days)) lastRaw = raw;
        try {
          validated = mergeAndValidateAIPeriodChunk(raw, {
            chunkDates: chunk.dates,
            policies,
            exercises,
            context,
            dailyTime: time,
            existingSessions: effectiveExisting,
            lockedBaseByDate,
            includeReport,
            lang,
            reconcile: false,
          });
          break;
        } catch (error) {
          if (attempt === 1) {
            if (raw && typeof raw === 'object' && Array.isArray(raw.days)) {
              validated = mergeAndValidateAIPeriodChunk(raw, {
                chunkDates: chunk.dates,
                policies,
                exercises,
                context,
                dailyTime: time,
                existingSessions: effectiveExisting,
                lockedBaseByDate,
                includeReport,
                lang,
                reconcile: true,
              });
              break;
            }
            throw error;
          }
          if (error.message.startsWith('AI_TRAINING_MAIN_MISSING')) {
            const { targetMin, targetMax, mainCountHint } = trainingDurationTargets(time, exercises);
            correctionHint = `Validation failed with "${error.message}". Every day with sessionType="training" MUST output ${mainCountHint} real main training exercises (phase "strength", "skill", or "accessory") plus 1–2 optional "cooldown" stretches in routine & prescriptions — NEVER return routine: [] or warm-up-only arrays on training days! Aim for total session time (including the 8 locked warm-ups) within ${targetMin}–${targetMax} minutes (never exceeding ${time} min), include preparation on the first strength exercise, use only candidate IDs, and do not repeat the 8 locked warm-up IDs.`;
          } else {
            correctionHint = `Validation failed with "${error.message}". Ensure every date matches editableDates, leave a 2–3 minute buffer under dailyTime=${time} minutes, include preparation on the first strength exercise, use only IDs from the candidate list, avoid repeating locked 8 warm-up IDs, and keep E-class jump contacts <= 24.`;
          }
        }
      }
    }

    sessions.push(...validated.sessions);
    rollingHistory.push(...validated.sessions.filter(session => !effectiveProtectedSet.has(session.date)));
    if (validated.report) coachReport = validated.report;

    const strengthSessions = validated.sessions.filter(
      day => day.prescriptions?.some(dose => dose.phase === 'strength'),
    ).length;
    weeklySummaries.push({
      week: chunk.week,
      from: chunk.dates[0],
      to: chunk.dates.at(-1),
      focus,
      strengthSessions,
      trainingSessions: validated.sessions.filter(day => day.sessionType === 'training').length,
      recoverySessions: validated.sessions.filter(day => day.sessionType === 'recovery').length,
      restDays: validated.sessions.filter(day => day.sessionType === 'rest' || !day.routine?.length).length,
      minutes: validated.sessions.reduce((sum, day) => sum + estimateSessionMinutes(day, exercises), 0),
    });
  }

  if (!coachReport && baseCoachReport) {
    coachReport = baseCoachReport;
  }

  const conclusion = coachReport
    ? formatCoachReportMarkdown(coachReport, lang)
    : weeklySummaries
      .map(summary => `${summary.week} (${summary.from} – ${summary.to}): ${summary.trainingSessions} ${lang === 'en' ? 'training' : '訓練'} · ${summary.recoverySessions} ${lang === 'en' ? 'recovery' : '恢復'}`)
      .join('\n');

  return {
    range: cleanRange,
    sessions,
    weeklySummaries,
    conclusion,
    coachReport,
    recentSummary,
    source: 'ai',
  };
}
