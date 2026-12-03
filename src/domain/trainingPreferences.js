import { isCalendarDate } from './dates.js';

export const WEEKLY_FOCUSES = ['balanced', 'strength', 'stability', 'coordination'];
export const BASIC_TARGET_REGIONS = ['legs', 'posterior', 'upper', 'core', 'power', 'conditioning'];
export const TARGET_GROUPS = [
  { key: 'upper', regions: ['chest', 'back', 'shoulder', 'arms', 'scapular', 'rotator_cuff', 'serratus', 'forearm'] },
  { key: 'lower', regions: ['glutes', 'quadriceps', 'hamstrings', 'adductors', 'hip', 'calves', 'ankle', 'thoracic'] },
];
export const TARGET_REGIONS = [...BASIC_TARGET_REGIONS, ...TARGET_GROUPS.flatMap(group => group.regions)];
export const MAX_TARGET_REGIONS = TARGET_REGIONS.length;

// Popular body-part & athletic targets surfaced directly in QuickPlanForm.
export const QUICK_TARGET_REGIONS = [
  'chest', 'back', 'shoulder', 'arms', 'core',
  'glutes', 'quadriceps', 'hamstrings', 'calves', 'power', 'conditioning',
];

// Legacy Firestore rules allowlist for weeklyIntent.targetRegions (size <= 4) so
// cloud writes remain backward-compatible even before firestore.rules is redeployed.
export const CLOUD_WEEKLY_INTENT_TARGETS = [
  'legs', 'posterior', 'upper', 'core',
  'serratus', 'scapular', 'rotator_cuff', 'chest', 'back', 'forearm',
  'glutes', 'quadriceps', 'hamstrings', 'adductors', 'calves',
];
const CLOUD_TARGET_FALLBACK = {
  shoulder: 'rotator_cuff',
  arms: 'upper',
  hip: 'glutes',
  ankle: 'calves',
  thoracic: 'core',
  power: 'legs',
  conditioning: 'legs',
};

export const STIFFNESS_REGIONS = ['hip', 'ankle', 'thoracic', 'shoulder'];
export const SORENESS_REGIONS = ['legs', 'posterior', 'calf', 'upper', 'core'];
export const selectedRegions = (value, allowed) => allowed.filter(item => Array.isArray(value) && value.includes(item)).slice(0, allowed === TARGET_REGIONS ? MAX_TARGET_REGIONS : 2);
export const TARGET_PATTERNS = {
  legs: ['squat_lunge'],
  posterior: ['hinge'],
  upper: ['push', 'pull'],
  core: ['core'],
  power: ['footwork_reaction'],
  conditioning: [],
  serratus: ['push'],
  scapular: ['pull'],
  rotator_cuff: [],
  chest: ['push'],
  back: ['pull'],
  shoulder: ['push', 'pull'],
  arms: ['push', 'pull'],
  forearm: [],
  glutes: ['hinge', 'squat_lunge'],
  quadriceps: ['squat_lunge'],
  hamstrings: ['hinge'],
  adductors: ['squat_lunge'],
  hip: ['hinge', 'squat_lunge'],
  calves: [],
  ankle: [],
  thoracic: ['core'],
};
export const MAX_WEEKLY_CHOICES = 8;
export const weeklyChoiceIds = value => [...new Set((Array.isArray(value) ? value : []).filter(id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(id)))].slice(0, MAX_WEEKLY_CHOICES);

// Only bounded planning intent, never health notes, factual logs or AI-generated claims.
export function createWeeklyIntent(context = {}, focus = 'balanced', dailyTime = 30) {
  return {
    focus: WEEKLY_FOCUSES.includes(focus) ? focus : 'balanced',
    targetRegions: selectedRegions(context.targetRegions, TARGET_REGIONS),
    stiffnessRegions: selectedRegions(context.stiffnessRegions, STIFFNESS_REGIONS),
    trainingDays: [...new Set((Array.isArray(context.trainingDays) ? context.trainingDays : [1, 2, 3, 4, 5]).filter(day => Number.isInteger(day) && day >= 1 && day <= 7))].sort(),
    badmintonDays: [...new Set((Array.isArray(context.badmintonDays) ? context.badmintonDays : []).filter(day => Number.isInteger(day) && day >= 1 && day <= 7))].sort(),
    dailyTime: Number(dailyTime), competitionDate: isCalendarDate(context.competitionDate) ? context.competitionDate : '',
    ...(weeklyChoiceIds(context.weeklyExerciseIds).length ? { weeklyExerciseIds: weeklyChoiceIds(context.weeklyExerciseIds) } : {}),
  };
}

/**
 * Project a weeklyIntent to the legacy Firestore rules targetRegions schema
 * (max 4 legacy keys) so cloud writes never fail PERMISSION_DENIED before rules redeploy.
 */
export function cloudSafeWeeklyIntent(intent) {
  if (!intent || typeof intent !== 'object') return intent;
  const allowed = new Set(CLOUD_WEEKLY_INTENT_TARGETS);
  const projected = [];
  for (const region of Array.isArray(intent.targetRegions) ? intent.targetRegions : []) {
    const mapped = allowed.has(region) ? region : CLOUD_TARGET_FALLBACK[region];
    if (mapped && !projected.includes(mapped)) projected.push(mapped);
    if (projected.length >= 4) break;
  }
  return { ...intent, targetRegions: projected };
}

export function normalizeWeeklyIntent(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).some(key => !['focus', 'targetRegions', 'stiffnessRegions', 'badmintonDays', 'dailyTime', 'competitionDate', 'weeklyExerciseIds', 'trainingDays'].includes(key))
    || !WEEKLY_FOCUSES.includes(value.focus) || !Number.isFinite(value.dailyTime) || value.dailyTime < 5 || value.dailyTime > 240
    || !Array.isArray(value.badmintonDays) || value.badmintonDays.length > 7 || value.badmintonDays.some(day => !Number.isInteger(day) || day < 1 || day > 7)
    || (value.competitionDate !== '' && !isCalendarDate(value.competitionDate))) return null;
  for (const [key, allowed] of [['targetRegions', TARGET_REGIONS], ['stiffnessRegions', STIFFNESS_REGIONS]]) {
    if (!Array.isArray(value[key]) || value[key].length > (key === 'targetRegions' ? MAX_TARGET_REGIONS : 2) || value[key].some(item => !allowed.includes(item)) || new Set(value[key]).size !== value[key].length) return null;
  }
  if (value.trainingDays !== undefined && (!Array.isArray(value.trainingDays) || value.trainingDays.length > 7 || value.trainingDays.some(day => !Number.isInteger(day) || day < 1 || day > 7) || new Set(value.trainingDays).size !== value.trainingDays.length)) return null;
  if (value.weeklyExerciseIds !== undefined && (!Array.isArray(value.weeklyExerciseIds) || value.weeklyExerciseIds.length > MAX_WEEKLY_CHOICES
    || weeklyChoiceIds(value.weeklyExerciseIds).length !== value.weeklyExerciseIds.length)) return null;
  return createWeeklyIntent(value, value.focus, value.dailyTime);
}
