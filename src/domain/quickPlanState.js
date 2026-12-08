import { isCalendarDate, localDate } from './dates.js';
import { SORENESS_REGIONS, STIFFNESS_REGIONS } from './trainingPreferences.js';

const DAY_MS = 86400000;
const CLEAN_HEALTH_NOTES = /^(?:無|沒有|沒有疼痛|沒有受傷|正常|none|no pain|no injuries|no restrictions)[。.!\s]*$/i;
const ZH_DAYS = ['一', '二', '三', '四', '五', '六', '日'];
const EN_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Maximum number of unified care regions that can be selected at once (matches Firestore stiffness/soreness cap). */
export const MAX_CARE_REGIONS = 2;

/**
 * Unified user-facing care regions mapped 1-to-1 onto existing domain fields
 * `stiffnessRegions` (max 2) and `sorenessRegions` (max 2) without schema changes.
 * @type {ReadonlyArray<{ id: string, stiffness: string | null, soreness: string, zh: string, en: string }>}
 */
export const CARE_REGIONS = Object.freeze([
  { id: 'shoulder', stiffness: 'shoulder', soreness: 'upper', zh: '肩背／手臂', en: 'Shoulders / upper' },
  { id: 'thoracic', stiffness: 'thoracic', soreness: 'core', zh: '胸椎／核心', en: 'Upper back / core' },
  { id: 'hip', stiffness: 'hip', soreness: 'legs', zh: '髖／大腿前側', en: 'Hip / front thigh' },
  { id: 'posterior', stiffness: null, soreness: 'posterior', zh: '臀部／腿後側', en: 'Glutes / hamstrings' },
  { id: 'ankle', stiffness: 'ankle', soreness: 'calf', zh: '小腿／腳踝', en: 'Calves / ankles' },
]);

function hasClinicalHealthNotes(context) {
  const notes = typeof context?.healthNotes === 'string' ? context.healthNotes.trim() : '';
  return notes.length > 0 && !CLEAN_HEALTH_NOTES.test(notes);
}

function resolveCareRegion(region) {
  if (typeof region !== 'string' || !region) return null;
  return CARE_REGIONS.find(
    item => item.id === region || item.stiffness === region || item.soreness === region,
  ) || null;
}

function normalizeWeekdays(days) {
  if (!Array.isArray(days)) return [];
  return [...new Set(days.filter(day => Number.isInteger(day) && day >= 1 && day <= 7))].sort((a, b) => a - b);
}

function formatWeekdaySpan(days, lang = 'zh') {
  const en = lang === 'en';
  if (!days.length) return '';
  if (days.length === 7) return en ? 'daily' : '每天';
  const labels = en ? EN_DAYS : ZH_DAYS;
  const contiguous = days.length >= 3 && days.every((day, index) => index === 0 || day === days[index - 1] + 1);
  if (contiguous) {
    const first = labels[days[0] - 1];
    const last = labels[days[days.length - 1] - 1];
    return en ? `${first}–${last}` : `週${first}–${last}`;
  }
  return en
    ? days.map(day => labels[day - 1]).join('/')
    : `週${days.map(day => labels[day - 1]).join('、')}`;
}

/**
 * Derive a 3-state body mood ('normal' | 'tired' | 'care') from planning context.
 * @param {object | null | undefined} context
 * @returns {'normal' | 'tired' | 'care'}
 */
export function deriveBodyMood(context) {
  if (!context || typeof context !== 'object') return 'normal';
  const hasSoreness = Array.isArray(context.sorenessRegions) && context.sorenessRegions.length > 0;
  if (
    context.healthStatus === 'restricted'
    || context.recoveryState === 'recover'
    || (hasSoreness && context.sorenessImpact === 'limited')
  ) {
    return 'care';
  }
  if (context.recoveryState === 'reduce' || hasSoreness) {
    return 'tired';
  }
  return 'normal';
}

/**
 * Apply a 3-state body mood onto planning context without mutating input.
 * - `'care'` sets `recoveryState: 'recover'` and preserves explicit Library `healthStatus: 'restricted'`
 *   only when already restricted, keeping `'unrestricted'` otherwise so Free Rules / manual picks
 *   generate safe recovery sessions instead of all-rest `{}`.
 * - `'tired'` sets `recoveryState: 'reduce'` and preserves `'restricted'` only when clinical `healthNotes` exist.
 * - `'normal'` clears soreness & stiffness regions and resets `recoveryState: 'normal'`, clearing stale
 *   `'restricted'` status unless clinical `healthNotes` are present.
 * @param {object | null | undefined} context
 * @param {'normal' | 'tired' | 'care'} mood
 * @returns {object}
 */
export function applyBodyMood(context, mood) {
  const base = context && typeof context === 'object' ? context : {};
  const hasSoreness = Array.isArray(base.sorenessRegions) && base.sorenessRegions.length > 0;
  const clinicalNotes = hasClinicalHealthNotes(base);

  if (mood === 'care') {
    return {
      ...base,
      recoveryState: 'recover',
      healthStatus: base.healthStatus === 'restricted' || clinicalNotes ? 'restricted' : 'unrestricted',
      sorenessImpact: hasSoreness ? 'limited' : 'unknown',
    };
  }
  if (mood === 'tired') {
    return {
      ...base,
      recoveryState: 'reduce',
      healthStatus: clinicalNotes ? 'restricted' : 'unrestricted',
      sorenessImpact: hasSoreness ? 'mild' : 'unknown',
    };
  }
  return {
    ...base,
    recoveryState: 'normal',
    healthStatus: clinicalNotes ? 'restricted' : 'unrestricted',
    sorenessRegions: [],
    stiffnessRegions: [],
    sorenessImpact: 'unknown',
  };
}

/**
 * Derive selected unified care-region IDs from `stiffnessRegions` and `sorenessRegions`.
 * @param {object | null | undefined} context
 * @returns {string[]}
 */
export function deriveCareRegions(context) {
  if (!context || typeof context !== 'object') return [];
  const stiffness = Array.isArray(context.stiffnessRegions) ? context.stiffnessRegions : [];
  const soreness = Array.isArray(context.sorenessRegions) ? context.sorenessRegions : [];
  return CARE_REGIONS
    .filter(item => (item.stiffness && stiffness.includes(item.stiffness)) || (item.soreness && soreness.includes(item.soreness)))
    .map(item => item.id);
}

/**
 * Toggle a unified care region (or raw stiffness/soreness tag) immutably while
 * preserving Firestore `stiffnessRegions` (max 2) and `sorenessRegions` (max 2) limits.
 * @param {object | null | undefined} context
 * @param {string} region - Unified `CARE_REGIONS` id or raw stiffness/soreness tag
 * @param {'normal' | 'tired' | 'care'} [bodyMood]
 * @returns {object}
 */
export function toggleCareRegion(context, region, bodyMood) {
  const base = context && typeof context === 'object' ? context : {};
  const entry = resolveCareRegion(region);
  if (!entry) return base;

  const mood = bodyMood || deriveBodyMood(base);
  const stiffness = (Array.isArray(base.stiffnessRegions) ? base.stiffnessRegions : [])
    .filter(item => STIFFNESS_REGIONS.includes(item));
  const soreness = (Array.isArray(base.sorenessRegions) ? base.sorenessRegions : [])
    .filter(item => SORENESS_REGIONS.includes(item));

  const isSelected = Boolean(
    (entry.stiffness && stiffness.includes(entry.stiffness))
    || (entry.soreness && soreness.includes(entry.soreness)),
  );

  if (isSelected) {
    const nextStiffness = entry.stiffness ? stiffness.filter(item => item !== entry.stiffness) : stiffness;
    const nextSoreness = entry.soreness ? soreness.filter(item => item !== entry.soreness) : soreness;
    return {
      ...base,
      stiffnessRegions: nextStiffness,
      sorenessRegions: nextSoreness,
      sorenessImpact: nextSoreness.length ? (mood === 'care' ? 'limited' : 'mild') : 'unknown',
    };
  }

  const currentCare = deriveCareRegions({ stiffnessRegions: stiffness, sorenessRegions: soreness });
  if (currentCare.length >= MAX_CARE_REGIONS) return base;

  const explicitSorenessTag = SORENESS_REGIONS.includes(region) && !STIFFNESS_REGIONS.includes(region);
  const useSoreness = mood === 'care' || !entry.stiffness || explicitSorenessTag;

  if (useSoreness) {
    if (soreness.length >= MAX_CARE_REGIONS) return base;
    const nextSoreness = [...soreness, entry.soreness];
    return {
      ...base,
      stiffnessRegions: stiffness,
      sorenessRegions: nextSoreness,
      sorenessImpact: mood === 'care' ? 'limited' : 'mild',
    };
  }

  if (stiffness.length >= MAX_CARE_REGIONS) return base;
  return {
    ...base,
    stiffnessRegions: [...stiffness, entry.stiffness],
    sorenessRegions: soreness,
  };
}

/**
 * Compute an inclusive planning date range spanning 1..28 days.
 * Keeps `currentFrom` when it is a valid calendar date >= `today`, else clamps to `today`.
 * @param {string} currentFrom
 * @param {number | string} days
 * @param {string} [today]
 * @returns {{ from: string, to: string }}
 */
export function presetRangeDates(currentFrom, days, today = localDate()) {
  const safeToday = isCalendarDate(today) ? today : localDate();
  const from = isCalendarDate(currentFrom) && currentFrom >= safeToday ? currentFrom : safeToday;
  const parsedDays = Number(days);
  const span = Number.isFinite(parsedDays) ? Math.max(1, Math.min(28, Math.round(parsedDays))) : 7;
  const to = new Date(Date.parse(`${from}T12:00:00Z`) + (span - 1) * DAY_MS).toISOString().slice(0, 10);
  return { from, to };
}

/**
 * Build concise status chips for Plan B's collapsible "My fixed schedule & conditions" strip.
 * @param {object} [params]
 * @param {object} [params.context]
 * @param {number | string} [params.time]
 * @param {'template' | 'ai'} [params.plannerMode]
 * @param {boolean} [params.dailyRequiredWarmup]
 * @param {string[]} [params.dailyRequiredIds]
 * @param {'zh' | 'en'} [params.lang]
 * @returns {string[]}
 */
export function summarizeFixedSchedule({
  context = {},
  time,
  plannerMode = 'template',
  dailyRequiredWarmup,
  dailyRequiredIds,
  lang = 'zh',
} = {}) {
  const en = lang === 'en';
  const ctx = context && typeof context === 'object' ? context : {};
  const chips = [];

  const trainingDays = Array.isArray(ctx.trainingDays)
    ? normalizeWeekdays(ctx.trainingDays)
    : [1, 2, 3, 4, 5];
  if (trainingDays.length > 0) {
    const span = formatWeekdaySpan(trainingDays, lang);
    chips.push(en ? `Train ${span}` : `訓練 ${span}`);
  } else {
    chips.push(en ? 'No training days' : '未選訓練日');
  }

  const parsedTime = Number(time);
  if (time !== undefined && time !== '' && time !== null && Number.isFinite(parsedTime) && parsedTime >= 5 && parsedTime <= 240) {
    chips.push(en ? `${Math.round(parsedTime)} min/session` : `每次 ${Math.round(parsedTime)} 分`);
  }

  const courtDays = normalizeWeekdays(ctx.badmintonDays);
  if (courtDays.length > 0) {
    const span = formatWeekdaySpan(courtDays, lang);
    chips.push(en ? `Court ${span}` : `球日 ${span}`);
  }

  const warmupLocked = dailyRequiredWarmup !== undefined
    ? dailyRequiredWarmup !== false
    : ctx.dailyRequiredWarmup !== false;

  if (plannerMode === 'ai') {
    chips.push(
      warmupLocked
        ? (en ? '8-move warm-up locked' : '八段暖身鎖定')
        : (en ? 'AI custom warm-up' : 'AI 自由暖身'),
    );
    const reqIds = Array.isArray(dailyRequiredIds)
      ? dailyRequiredIds
      : (Array.isArray(ctx.dailyRequiredExerciseIds) ? ctx.dailyRequiredExerciseIds : []);
    if (reqIds.length > 0) {
      chips.push(en ? `${reqIds.length} must-have` : `必排 ${reqIds.length} 項`);
    }
  }

  const weeklyIds = Array.isArray(ctx.weeklyExerciseIds) ? ctx.weeklyExerciseIds : [];
  if (weeklyIds.length > 0) {
    chips.push(en ? `${weeklyIds.length} pinned` : `指定動作 ${weeklyIds.length} 項`);
  }

  const competitionDate = typeof ctx.competitionDate === 'string' && isCalendarDate(ctx.competitionDate)
    ? ctx.competitionDate
    : '';
  if (competitionDate) {
    chips.push(en ? `Event ${competitionDate}` : `比賽 ${competitionDate}`);
  }

  const equipmentCount = Array.isArray(ctx.equipment) ? ctx.equipment.length : 0;
  chips.push(
    equipmentCount > 0
      ? (en ? `${equipmentCount} equipment` : `器材 ${equipmentCount} 項`)
      : (en ? 'Bodyweight only' : '純徒手'),
  );

  return chips;
}

/**
 * Build short status chips for the collapsed Advanced Customization disclosure header.
 * Kept exported for backward compatibility with existing callers and tests.
 */
export function summarizeAdvancedSettings({
  context = {},
  plannerMode = 'template',
  dailyRequiredWarmup = true,
  dailyRequiredIds = [],
  lang = 'zh',
} = {}) {
  const en = lang === 'en';
  const ctx = context && typeof context === 'object' ? context : {};
  const chips = [];

  if (plannerMode === 'ai') {
    chips.push(
      dailyRequiredWarmup !== false
        ? (en ? '8-move warm-up locked' : '八段暖身鎖定')
        : (en ? 'AI custom warm-up' : 'AI 自由暖身'),
    );
    const reqIds = Array.isArray(dailyRequiredIds)
      ? dailyRequiredIds
      : (Array.isArray(ctx.dailyRequiredExerciseIds) ? ctx.dailyRequiredExerciseIds : []);
    if (reqIds.length > 0) {
      chips.push(en ? `${reqIds.length} must-have` : `必排 ${reqIds.length} 項`);
    }
  }

  const weeklyIds = Array.isArray(ctx.weeklyExerciseIds) ? ctx.weeklyExerciseIds : [];
  if (weeklyIds.length > 0) {
    chips.push(en ? `${weeklyIds.length} pinned` : `指定動作 ${weeklyIds.length} 項`);
  }

  const competitionDate = typeof ctx.competitionDate === 'string' && isCalendarDate(ctx.competitionDate)
    ? ctx.competitionDate
    : '';
  if (competitionDate) {
    chips.push(en ? `Event ${competitionDate}` : `比賽 ${competitionDate}`);
  }

  const equipmentCount = Array.isArray(ctx.equipment) ? ctx.equipment.length : 0;
  chips.push(
    equipmentCount > 0
      ? (en ? `${equipmentCount} equipment` : `器材 ${equipmentCount} 項`)
      : (en ? 'Bodyweight only' : '純徒手'),
  );

  return chips;
}
