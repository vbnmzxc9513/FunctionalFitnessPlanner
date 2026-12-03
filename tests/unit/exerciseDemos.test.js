import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CATALOG_DEMO_MAP,
  DEMO_ARCHETYPES,
  FRONT_JOINTS,
  SIDE_JOINTS,
  VALID_PROPS,
  resolveExerciseDemo,
  sampleDemoPose,
} from '../../src/data/exerciseDemos.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EXERCISES_PATH = path.join(ROOT_DIR, 'src', 'data', 'badmintonExercises.json');
const exercises = JSON.parse(await readFile(EXERCISES_PATH, 'utf8'));

test('all 95 built-in exercises have explicit CATALOG_DEMO_MAP entries and resolve with inferred === false', () => {
  assert.equal(exercises.length, 95);
  assert.equal(Object.keys(CATALOG_DEMO_MAP).length, 95);
  assert.deepEqual(
    Object.keys(CATALOG_DEMO_MAP).sort(),
    exercises.map(ex => ex.catalogCode).sort(),
    'CATALOG_DEMO_MAP must match built-in catalog codes 1-to-1 with zero orphaned entries',
  );

  for (const exercise of exercises) {
    assert.ok(
      CATALOG_DEMO_MAP[exercise.catalogCode],
      `Missing CATALOG_DEMO_MAP entry for ${exercise.catalogCode} (${exercise.id})`,
    );

    const resolvedWithObj = resolveExerciseDemo(exercise.id, exercise);
    assert.equal(resolvedWithObj.inferred, false, `${exercise.catalogCode} should not be inferred`);
    assert.equal(resolvedWithObj.catalogCode, exercise.catalogCode);
    assert.ok(DEMO_ARCHETYPES[resolvedWithObj.archetypeKey], `${exercise.catalogCode} archetype must exist`);
    assert.ok(VALID_PROPS.has(resolvedWithObj.prop), `${exercise.catalogCode} prop ${resolvedWithObj.prop} must be valid`);
    assert.ok(Array.isArray(resolvedWithObj.highlight) && resolvedWithObj.highlight.length > 0);
    assert.ok(Number.isFinite(resolvedWithObj.duration) && resolvedWithObj.duration >= 1000);

    for (const lang of ['zh', 'en']) {
      const phases = resolvedWithObj.phases[lang];
      assert.ok(Array.isArray(phases) && phases.length >= 2, `${exercise.catalogCode} must have ${lang} phases`);
      assert.equal(phases[0].at, 0, `${exercise.catalogCode} ${lang} phases must start at 0`);
      let prevAt = -1;
      for (const ph of phases) {
        assert.ok(ph.at >= prevAt && ph.at <= 1, `${exercise.catalogCode} ${lang} phase at out of order`);
        assert.ok(typeof ph.label === 'string' && ph.label.trim().length > 0);
        prevAt = ph.at;
      }
    }

    // Also resolves by built-in ID alone (including legacy IDs like bulgarian, dead_bug, shoulder_press, plank_row, weighted_lunge)
    const resolvedById = resolveExerciseDemo(exercise.id);
    assert.equal(resolvedById.inferred, false, `${exercise.id} should resolve directly without exercise object`);
    assert.equal(resolvedById.catalogCode, exercise.catalogCode);
  }
});

test('every archetype in DEMO_ARCHETYPES has valid view, sorted keyframes 0..1, complete joints, and in-bounds finite coordinates', () => {
  const keys = Object.keys(DEMO_ARCHETYPES);
  assert.ok(keys.length >= 35, `Expected at least 35 archetypes, got ${keys.length}`);

  for (const [key, archetype] of Object.entries(DEMO_ARCHETYPES)) {
    assert.ok(archetype.view === 'side' || archetype.view === 'front', `${key}: invalid view ${archetype.view}`);
    assert.ok(Number.isFinite(archetype.duration) && archetype.duration >= 1000, `${key}: invalid duration`);
    assert.ok(VALID_PROPS.has(archetype.defaultProp), `${key}: invalid defaultProp ${archetype.defaultProp}`);
    assert.ok(Array.isArray(archetype.defaultHighlight) && archetype.defaultHighlight.length > 0, `${key}: empty highlight`);

    for (const lang of ['zh', 'en']) {
      const phases = archetype.phases?.[lang];
      assert.ok(Array.isArray(phases) && phases.length >= 2, `${key}: missing ${lang} phases`);
      assert.equal(phases[0].at, 0, `${key}: ${lang} phase must start at 0`);
      for (const ph of phases) {
        assert.ok(typeof ph.label === 'string' && ph.label.trim().length > 0, `${key}: empty ${lang} phase label`);
      }
    }

    const expectedJoints = archetype.view === 'side' ? SIDE_JOINTS : FRONT_JOINTS;
    const kfs = archetype.keyframes;
    assert.ok(Array.isArray(kfs) && kfs.length >= 2, `${key}: needs >= 2 keyframes`);
    assert.equal(kfs[0].t, 0, `${key}: first keyframe must be at t=0`);
    assert.equal(kfs[kfs.length - 1].t, 1, `${key}: last keyframe must be at t=1`);

    let prevT = -1;
    for (const kf of kfs) {
      assert.ok(kf.t > prevT && kf.t <= 1, `${key}: keyframes must be strictly increasing`);
      prevT = kf.t;
      assert.deepEqual(
        Object.keys(kf.p).sort(),
        [...expectedJoints].sort(),
        `${key} @ t=${kf.t}: joint keys mismatch`,
      );
      for (const [joint, coords] of Object.entries(kf.p)) {
        assert.ok(Array.isArray(coords) && coords.length === 2, `${key}.${joint} must be [x, y]`);
        const [x, y] = coords;
        assert.ok(Number.isFinite(x) && x >= 0 && x <= 320, `${key}.${joint} x=${x} out of [0..320]`);
        assert.ok(Number.isFinite(y) && y >= 0 && y <= 206, `${key}.${joint} y=${y} out of [0..206]`);
      }
    }
  }
});

test('sampleDemoPose interpolates smoothly at t = 0, 0.25, 0.5, 0.75, 1 and clamps edge inputs', () => {
  const samplePoints = [0, 0.25, 0.5, 0.75, 1];

  for (const [key, archetype] of Object.entries(DEMO_ARCHETYPES)) {
    const expectedJoints = archetype.view === 'side' ? SIDE_JOINTS : FRONT_JOINTS;
    for (const t of samplePoints) {
      const pose = sampleDemoPose(archetype, t);
      assert.deepEqual(Object.keys(pose).sort(), [...expectedJoints].sort(), `${key} @ t=${t}`);
      for (const [joint, [x, y]] of Object.entries(pose)) {
        assert.ok(Number.isFinite(x) && x >= 0 && x <= 320, `${key}.${joint} @ t=${t} x=${x}`);
        assert.ok(Number.isFinite(y) && y >= 0 && y <= 206, `${key}.${joint} @ t=${t} y=${y}`);
      }
    }
  }

  // Exact match at endpoints & intermediate interpolation check
  const bss = DEMO_ARCHETYPES.bulgarian_split_squat;
  assert.deepEqual(sampleDemoPose(bss, 0).hip, bss.keyframes[0].p.hip);
  assert.deepEqual(sampleDemoPose(bss, 1).hip, bss.keyframes[bss.keyframes.length - 1].p.hip);
  const mid = sampleDemoPose(bss, 0.25);
  assert.ok(mid.hip[1] > bss.keyframes[0].p.hip[1] && mid.hip[1] < bss.keyframes[1].p.hip[1]);

  // Clamping out-of-range inputs
  assert.deepEqual(sampleDemoPose(bss, -0.5).hip, bss.keyframes[0].p.hip);
  assert.deepEqual(sampleDemoPose(bss, 1.5).hip, bss.keyframes[bss.keyframes.length - 1].p.hip);
});

test('custom and AI-generated exercises infer valid archetypes and props with inferred === true', () => {
  const cases = [
    {
      id: 'custom_rdl',
      exercise: { name: '啞鈴羅馬尼亞硬舉', bodyParts: ['legs'], equipmentOptions: ['dumbbell'] },
      expectedArchetype: 'hip_hinge',
      expectedProp: 'dumbbell',
    },
    {
      id: 'custom_chest',
      exercise: { name: '坐姿胸推', bodyParts: ['chest'], equipmentOptions: ['cable'] },
      expectedArchetype: 'standing_cable_press',
      expectedProp: 'cable',
    },
    {
      id: 'custom_bss',
      exercise: { name: '保加利亞分腿蹲', bodyParts: ['legs'] },
      expectedArchetype: 'bulgarian_split_squat',
      expectedProp: 'bulgarian',
    },
    {
      id: 'custom_side_plank',
      exercise: { name: '側棒式', bodyParts: ['core'] },
      expectedArchetype: 'side_plank',
      expectedProp: 'mat',
    },
    {
      id: 'custom_unknown',
      exercise: { name: '未知自訂動作' },
      expectedArchetype: 'goblet_squat',
      expectedProp: 'none',
    },
  ];

  for (const c of cases) {
    const resolved = resolveExerciseDemo(c.id, c.exercise);
    assert.equal(resolved.inferred, true, `${c.exercise.name} should be inferred`);
    assert.equal(resolved.catalogCode, null);
    assert.equal(resolved.archetypeKey, c.expectedArchetype, `${c.exercise.name} archetype`);
    assert.equal(resolved.prop, c.expectedProp, `${c.exercise.name} prop`);
    assert.ok(VALID_PROPS.has(resolved.prop));
    const pose = sampleDemoPose(resolved.archetype, 0.45);
    assert.ok(Object.keys(pose).length >= SIDE_JOINTS.length);
  }
});
