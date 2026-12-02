import { exercisePhase } from './phases.js';
import { catalogExercises } from './exerciseCatalog.js';
import { classifyBalanceExercise } from './weeklyBalance.js';
import { TARGET_PATTERNS, TARGET_REGIONS } from './trainingPreferences.js';

const CATALOG = catalogExercises();
// Curated contributing movements, not muscle-isolation claims or measured outcomes.
const TARGET_CODES = {
  serratus: ['A07', 'C07'], scapular: ['C06'], rotator_cuff: ['C05'],
  chest: ['C17', 'C02', 'C03', 'C11', 'C26'],
  back: ['C01', 'C04', 'C06', 'C10', 'C14', 'C16', 'C22', 'C23', 'C24', 'C25'],
  shoulder: ['C18', 'C21', 'E11', 'A07', 'A08', 'A09', 'A18', 'C05', 'C06', 'C07', 'C12', 'C13', 'C15', 'C22', 'C26'],
  arms: ['C19', 'C20', 'C21'],
  forearm: ['C08', 'C09', 'C25', 'C27'],
  glutes: ['B19', 'B01', 'B02', 'B05', 'B06', 'B09', 'B10', 'B11', 'B12', 'B18', 'B21', 'B22'],
  quadriceps: ['B01', 'B02', 'B10', 'B12', 'B18'],
  hamstrings: ['B19', 'B03', 'B04', 'B05', 'B11', 'B21', 'B22'],
  adductors: ['B02', 'B20'],
  hip: ['B19', 'A03', 'A04', 'A05', 'A15', 'A17', 'B02', 'B05', 'B09', 'B16', 'B17', 'B20', 'D10'],
  calves: ['B07', 'B08', 'B23'],
  ankle: ['A02', 'A19', 'B07', 'B08', 'B13', 'B14', 'B15', 'B23', 'E04', 'H01', 'H02'],
  thoracic: ['A06', 'A09', 'A10', 'A11', 'A17', 'H12'],
};
export const TARGET_ACCESSORIES = {
  core: ['D01', 'D02', 'D04'],
  serratus: ['C07', 'A07'],
  scapular: ['C06'],
  rotator_cuff: ['C05'],
  shoulder: ['C05', 'C06'],
  forearm: ['C09', 'C08'],
  calves: ['B07', 'B08'],
  ankle: ['B07', 'B08'],
  hip: ['B09', 'B05'],
};

const CUSTOM_BODY_PART_MAP = {
  shoulder: ['shoulder'],
  arms: ['arms', 'forearm'],
  hip: ['hip', 'glutes'],
  ankle: ['ankle', 'foot', 'calves'],
  thoracic: ['thoracic'],
  chest: ['chest'],
  back: ['back'],
  forearm: ['forearm'],
  glutes: ['glutes'],
  quadriceps: ['quadriceps'],
  hamstrings: ['hamstrings'],
  adductors: ['adductors'],
  calves: ['calves'],
};

export function matchesTrainingTarget(region, id, exercise) {
  if (TARGET_CODES[region]) {
    if (CATALOG[id]?.catalogCode === exercise?.catalogCode && TARGET_CODES[region].includes(exercise?.catalogCode)) {
      return true;
    }
    // Support user-created custom exercises via their declared bodyParts (never overriding strict clinical codes on catalog exercises).
    if (!exercise?.catalogCode && Array.isArray(exercise?.bodyParts) && CUSTOM_BODY_PART_MAP[region]) {
      return exercise.bodyParts.some(part => CUSTOM_BODY_PART_MAP[region].includes(part));
    }
    return false;
  }
  if (region === 'power') {
    return exercise?.type === 'power'
      || ['power', 'footwork', 'reaction'].includes(exercise?.category)
      || classifyBalanceExercise(id, exercise).patterns.includes('footwork_reaction');
  }
  if (region === 'conditioning') {
    return exercise?.category === 'conditioning';
  }
  return (TARGET_PATTERNS[region] || []).some(pattern => classifyBalanceExercise(id, exercise).patterns.includes(pattern));
}
export const exerciseTrainingTargets = (id, exercise) => TARGET_REGIONS.filter(region => matchesTrainingTarget(region, id, exercise));

export function trainingTargetReport(sessions = [], exercises = {}, regions = []) {
  return regions.map(region => {
    const days = sessions.filter(day => (day.routine || []).some(id => ['strength', 'accessory'].includes(exercisePhase(day, id, exercises[id])) && matchesTrainingTarget(region, id, exercises[id])));
    // A full flow contains serratus/scapular activation; that is not dedicated strength work.
    const activation = ['serratus', 'scapular'].includes(region) ? sessions.filter(day => (day.routine || []).some(id => ['warmup', 'recovery'].includes(exercisePhase(day, id, exercises[id])) && ['A12', 'A13', 'A07'].includes(exercises[id]?.catalogCode))) : [];
    return { region, dates: [...new Set(days.map(day => day.date || day.day))], activationDates: [...new Set(activation.map(day => day.date || day.day))] };
  });
}
