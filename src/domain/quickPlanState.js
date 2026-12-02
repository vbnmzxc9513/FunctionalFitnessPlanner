import { isCalendarDate, localDate } from './dates.js';

const DAY_MS = 86400000;

/**
 * Derive a 3-state body mood ('normal' | 'tired' | 'care') from planning context.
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
 */
export function applyBodyMood(context, mood) {
  const base = context && typeof context === 'object' ? context : {};
  const hasSoreness = Array.isArray(base.sorenessRegions) && base.sorenessRegions.length > 0;

  if (mood === 'care') {
    return {
      ...base,
      recoveryState: 'recover',
      healthStatus: 'restricted',
      sorenessImpact: hasSoreness ? 'limited' : 'unknown',
    };
  }
  if (mood === 'tired') {
    return {
      ...base,
      recoveryState: 'reduce',
      healthStatus: 'unrestricted',
      sorenessImpact: hasSoreness ? 'mild' : 'unknown',
    };
  }
  return {
    ...base,
    recoveryState: 'normal',
    healthStatus: 'unrestricted',
    sorenessRegions: [],
    sorenessImpact: 'unknown',
  };
}

/**
 * Compute an inclusive planning date range spanning 1..28 days.
 * Keeps `currentFrom` when it is a valid calendar date >= `today`, else clamps to `today`.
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
 * Build short status chips for the collapsed Advanced Customization disclosure header.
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
