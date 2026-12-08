import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  ChevronDown,
  ExternalLink,
  HeartPulse,
  Loader2,
  MessageSquare,
  Pin,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import AiAuthBar from './AiAuthBar.jsx';
import { enumeratePeriodDates, normalizePlanningRange } from '../domain/periodPlanning.js';
import { MAX_TARGET_REGIONS, QUICK_TARGET_REGIONS } from '../domain/trainingPreferences.js';
import { MAX_DAILY_REQUIRED } from '../domain/planning.js';
import { DAILY_WARMUP_IDS } from '../domain/quickWorkouts.js';
import {
  CARE_REGIONS,
  MAX_CARE_REGIONS,
  applyBodyMood,
  deriveBodyMood,
  deriveCareRegions,
  presetRangeDates,
  summarizeFixedSchedule,
  toggleCareRegion,
} from '../domain/quickPlanState.js';
import './quick-plan-form.css';

const FOCUS_OPTIONS = [
  {
    value: 'balanced',
    zhTitle: '均衡打底',
    zhDesc: '全身肌力與活動度平衡',
    enTitle: 'Balanced',
    enDesc: 'Full-body strength & mobility',
  },
  {
    value: 'coordination',
    zhTitle: '步法協調',
    zhDesc: '步法轉換與核心控制',
    enTitle: 'Coordination',
    enDesc: 'Footwork & core control',
  },
  {
    value: 'stability',
    zhTitle: '關節穩定',
    zhDesc: '肩踝防護與單腳穩定',
    enTitle: 'Stability',
    enDesc: 'Joint protection & balance',
  },
  {
    value: 'strength',
    zhTitle: '肌力強化',
    zhDesc: '上下肢力量與爆發',
    enTitle: 'Strength',
    enDesc: 'Upper & lower body power',
  },
];

const BODY_MOOD_OPTIONS = [
  {
    value: 'normal',
    zhTitle: '標準推進',
    zhDesc: '按目標完整排課，全力達成重點',
    enTitle: 'Target pace',
    enDesc: 'Full goal-driven training',
  },
  {
    value: 'tired',
    zhTitle: '溫和減量',
    zhDesc: '略降組數強度，仍維持訓練節奏',
    enTitle: 'Lighter load',
    enDesc: 'Moderate volume, keep momentum',
  },
  {
    value: 'care',
    zhTitle: '保守防護',
    zhDesc: '避開不適部位，強化穩定與活動度',
    enTitle: 'Protective',
    enDesc: 'Protect sore areas, focus on stability',
  },
];

const COURT_INTENSITIES = [
  { value: 'light', zh: '輕度', en: 'Light' },
  { value: 'mixed', zh: '中強度', en: 'Moderate' },
  { value: 'hard', zh: '高強度', en: 'Hard' },
];

const QUICK_NOTE_CHIPS = {
  zh: [
    '想加強下肢爆發',
    '肩膀微緊，少過頭推',
    '多練單腳穩定與步法',
    '這週輕鬆練、多伸展',
  ],
  en: [
    'More lower-body power',
    'Shoulder feels tight, avoid overhead',
    'Focus on single-leg balance & footwork',
    'Keep it light with extra mobility',
  ],
};

function formatShortDate(date) {
  if (!date || date.length < 10) return '';
  return `${date.slice(5, 7)}/${date.slice(8, 10)}`;
}

export default function QuickPlanForm({
  range,
  onChangeRange,
  today,
  lang = 'zh',
  t,
  exercises = {},
  profile,
  onUpdateProfile,
  onToggleWeekly,
  plannerMode = 'template',
  onSwitchMode,
  busy = false,
  onGenerate,
  message = '',
  onChangeMessage,
  uid,
  apiKey = '',
  onSaveKey,
  model = 'gemini-2.5-flash',
  availableModels = [],
  onSelectModel,
  aiMember = { active: false, loaded: true },
  usingMemberProxy = false,
  preferOwnKey = false,
  onTogglePreferOwnKey,
  onSignIn,
  onOpenLibrary,
  onOpenSettings,
  forceOpenSchedule = false,
  dailyRequiredWarmup = true,
  dailyRequiredIds = [],
  aiEligible = {},
  warmupCost = 10,
  requiredMinutes = 0,
  onToggleDailyRequiredWarmup,
  onToggleDailyRequiredExercise,
}) {
  const en = lang === 'en';
  const rawContext = profile?.context;
  const context = rawContext || {};
  const trainingDays = Array.isArray(context.trainingDays) ? context.trainingDays : [1, 2, 3, 4, 5];
  const badmintonDays = Array.isArray(context.badmintonDays) ? context.badmintonDays : [];
  const targetRegions = Array.isArray(context.targetRegions) ? context.targetRegions : [];
  const equipment = Array.isArray(context.equipment) ? context.equipment : [];
  const rawWeeklyIds = rawContext?.weeklyExerciseIds;
  const weeklyExerciseIds = Array.isArray(rawWeeklyIds) ? rawWeeklyIds : [];

  const [showCustomDates, setShowCustomDates] = useState(false);
  const [showTargetRegions, setShowTargetRegions] = useState(false);
  const [requiredQuery, setRequiredQuery] = useState('');

  const fixedScheduleRef = useRef(null);
  useLayoutEffect(() => {
    if (forceOpenSchedule && fixedScheduleRef.current) {
      fixedScheduleRef.current.open = true;
    }
  }, [forceOpenSchedule]);

  const dayLabels = en
    ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
    : ['一', '二', '三', '四', '五', '六', '日'];

  // Range validation & inclusive day count
  let rangeValid = true;
  let rangeDays = 0;
  try {
    rangeDays = enumeratePeriodDates(normalizePlanningRange(range, today)).length;
  } catch {
    rangeValid = false;
  }

  const parsedTime = Number(profile?.time);
  const timeValid = Number.isFinite(parsedTime) && parsedTime >= 5 && parsedTime <= 240;

  const bodyMood = deriveBodyMood(context);
  const careRegions = deriveCareRegions(context);

  const fixedChips = useMemo(
    () => summarizeFixedSchedule({
      context: rawContext || {},
      time: profile?.time,
      plannerMode,
      dailyRequiredWarmup,
      dailyRequiredIds,
      lang,
    }),
    [rawContext, profile?.time, plannerMode, dailyRequiredWarmup, dailyRequiredIds, lang],
  );

  const activeModelLabel = useMemo(() => {
    const match = availableModels.find(item => item.id === model);
    return match?.label || model;
  }, [availableModels, model]);

  const dailyRequiredOptions = useMemo(() => {
    const lockedSet = new Set(DAILY_WARMUP_IDS);
    const weeklySet = new Set(Array.isArray(rawWeeklyIds) ? rawWeeklyIds : []);
    const q = requiredQuery.trim().toLowerCase();
    const entries = Object.entries(aiEligible)
      .filter(([id, ex]) => ex.active !== false && !ex.deleted && !(dailyRequiredWarmup && lockedSet.has(id)))
      .filter(([id, ex]) => !q || [id, ex.name, ...(ex.aliases || []), ex.category || ''].join(' ').toLowerCase().includes(q));
    entries.sort(([idA, exA], [idB, exB]) => {
      const score = (id, ex) => (
        dailyRequiredIds.includes(id) ? 0
          : weeklySet.has(id) ? 1
            : ['warmup', 'recovery', 'core'].includes(ex.category) ? 2
              : ex.priority ? 3
                : 4
      );
      return score(idA, exA) - score(idB, exB) || String(exA.name || idA).localeCompare(String(exB.name || idB));
    });
    return entries.slice(0, q ? 12 : 6);
  }, [aiEligible, dailyRequiredIds, dailyRequiredWarmup, rawWeeklyIds, requiredQuery]);

  const updateContext = updater => {
    onUpdateProfile('context', previous => (
      typeof updater === 'function' ? updater(previous || {}) : { ...(previous || {}), ...updater }
    ));
  };

  const toggleDay = (field, dayNum) => {
    updateContext(previous => {
      const current = Array.isArray(previous[field]) ? previous[field] : [];
      const next = current.includes(dayNum)
        ? current.filter(d => d !== dayNum)
        : [...current, dayNum].sort((a, b) => a - b);
      return { ...previous, [field]: next };
    });
  };

  const toggleTargetRegion = region => {
    updateContext(previous => {
      const current = Array.isArray(previous.targetRegions) ? previous.targetRegions : [];
      const exists = current.includes(region);
      if (!exists && current.length >= MAX_TARGET_REGIONS) return previous;
      const next = exists ? current.filter(item => item !== region) : [...current, region];
      return { ...previous, targetRegions: next };
    });
  };

  const toggleQuickNote = phrase => {
    const current = String(message || '').trim();
    const sep = en ? '; ' : '、';
    if (current.includes(phrase)) {
      const parts = current
        .split(/[、;；\n]+/)
        .map(part => part.trim())
        .filter(part => part && part !== phrase);
      onChangeMessage(parts.join(sep));
    } else {
      onChangeMessage(current ? `${current}${sep}${phrase}` : phrase);
    }
  };

  const handleSubmit = event => {
    event.preventDefault();
    if (busy || !rangeValid || !timeValid) return;
    onGenerate();
  };

  const engineLabel = plannerMode === 'ai'
    ? (en ? 'AI Coach' : 'AI 教練排課')
    : (en ? 'Free Rules' : '免費規則排課');

  const submitSummary = rangeValid && timeValid
    ? (en
      ? `${rangeDays} days · ${parsedTime} min/session · ${engineLabel}`
      : `${rangeDays} 天 · 每次 ${parsedTime} 分 · ${engineLabel}`)
    : (en ? 'Check dates and time above to continue' : '請先確認上方日期與時間設定');

  return (
    <form
      data-testid="quick-plan-form"
      className="quick-plan-form"
      onSubmit={handleSubmit}
      noValidate
    >
      {/* Top Engine Switch & Shared AI Auth Bar */}
      <section className="qpf-engine-bar" data-testid="period-planner-mode">
        <div
          className="qpf-engine-segmented"
          role="group"
          aria-label={en ? 'Planning engine' : '排課引擎'}
        >
          <button
            type="button"
            data-testid="mode-ai"
            aria-pressed={plannerMode === 'ai'}
            disabled={busy}
            onClick={() => onSwitchMode('ai')}
          >
            <Sparkles size={15} aria-hidden="true" />
            {en ? 'AI Coach' : 'AI 教練排課'}
          </button>
          <button
            type="button"
            data-testid="mode-template"
            aria-pressed={plannerMode === 'template'}
            disabled={busy}
            onClick={() => onSwitchMode('template')}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            {en ? 'Free Rules' : '免費規則排課'}
          </button>
        </div>

        {plannerMode === 'ai' && (
          <AiAuthBar
            variant="planner"
            testIdPrefix="period"
            showModelControls={false}
            lang={lang}
            uid={uid}
            apiKey={apiKey}
            onSaveKey={onSaveKey}
            onSignIn={onSignIn}
            aiMember={aiMember}
            usingMemberProxy={usingMemberProxy}
            preferOwnKey={preferOwnKey}
            onTogglePreferOwnKey={onTogglePreferOwnKey}
            model={model}
            models={availableModels}
            onSelectModel={onSelectModel}
            busy={busy}
          />
        )}
      </section>

      {/* Collapsible Top Bar: My Fixed Schedule & Conditions */}
      <details
        ref={fixedScheduleRef}
        data-testid="quick-plan-fixed-schedule"
        className="qpf-fixed-schedule"
      >
        <summary>
          <div className="qpf-fixed-head">
            <span className="qpf-fixed-title">
              <SlidersHorizontal size={15} aria-hidden="true" />
              {en ? 'My fixed schedule & conditions' : '我的固定排程與條件'}
            </span>
            <span className="qpf-fixed-cue">
              {en ? 'Edit' : '調整'}
              <ChevronDown size={16} className="qpf-fixed-chevron" aria-hidden="true" />
            </span>
          </div>
          <div className="qpf-fixed-chips">
            {fixedChips.map(chip => (
              <span key={chip} className="qpf-summary-chip">{chip}</span>
            ))}
          </div>
        </summary>

        <div className="qpf-fixed-body">
          {/* a) Weekly Schedule */}
          <div className="qpf-fixed-section" data-testid="quick-plan-schedule">
            <div className="qpf-day-row" data-testid="training-days">
              <div className="qpf-sublabel">
                <span>{en ? 'Fitness training days' : '體能訓練日'}</span>
                <span className={`qpf-count-pill ${trainingDays.length ? '' : 'is-muted'}`}>
                  {trainingDays.length
                    ? (en ? `${trainingDays.length}d / wk` : `每週 ${trainingDays.length} 天`)
                    : (en ? 'None' : '未選')}
                </span>
              </div>
              <div className="qpf-day-grid" role="group" aria-label={en ? 'Fitness training days' : '體能訓練日'}>
                {dayLabels.map((label, index) => {
                  const dayNum = index + 1;
                  const active = trainingDays.includes(dayNum);
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      className="qpf-day-tile is-training"
                      aria-pressed={active}
                      aria-label={en ? `Fitness day ${label}` : `體能訓練日 週${label}`}
                      disabled={busy}
                      onClick={() => toggleDay('trainingDays', dayNum)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="qpf-day-row" data-testid="badminton-days">
              <div className="qpf-sublabel">
                <span>{en ? 'Badminton court days' : '打羽球日'}</span>
                <span className={`qpf-count-pill ${badmintonDays.length ? 'is-court' : 'is-muted'}`}>
                  {badmintonDays.length
                    ? (en ? `${badmintonDays.length}d / wk` : `每週 ${badmintonDays.length} 天`)
                    : (en ? 'None' : '未選')}
                </span>
              </div>
              <div className="qpf-day-grid" role="group" aria-label={en ? 'Badminton court days' : '打羽球日'}>
                {dayLabels.map((label, index) => {
                  const dayNum = index + 1;
                  const active = badmintonDays.includes(dayNum);
                  return (
                    <button
                      key={dayNum}
                      type="button"
                      className="qpf-day-tile is-court"
                      aria-pressed={active}
                      aria-label={en ? `Badminton day ${label}` : `打羽球日 週${label}`}
                      disabled={busy}
                      onClick={() => toggleDay('badmintonDays', dayNum)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {badmintonDays.length > 0 && (
              <div className="qpf-court-load" data-testid="court-load-fields">
                <div className="qpf-court-intensity">
                  <span className="qpf-court-intensity-label">
                    {en ? 'Court intensity' : '打球強度'}
                  </span>
                  <div className="qpf-pill-group" role="group" aria-label={en ? 'Court intensity' : '打球強度'}>
                    {COURT_INTENSITIES.map(item => {
                      const active = context.badmintonIntensity === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          className="qpf-court-pill"
                          aria-pressed={active}
                          disabled={busy}
                          onClick={() => updateContext({ badmintonIntensity: active ? 'unknown' : item.value })}
                        >
                          {en ? item.en : item.zh}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <label className="qpf-court-mins">
                  <span>{en ? 'Session (min)' : '單次時長（分）'}</span>
                  <input
                    type="number"
                    min="1"
                    max="360"
                    placeholder="90"
                    disabled={busy}
                    value={context.badmintonMinutes ?? ''}
                    onChange={event => updateContext({ badmintonMinutes: event.target.value })}
                  />
                </label>
              </div>
            )}
          </div>

          {/* b) Daily Must-Haves (AI mode only) */}
          {plannerMode === 'ai' && (
            <div className="qpf-fixed-section">
              <div className="period-daily-required" data-testid="period-daily-required">
                <div className="period-daily-required-head">
                  <span className="period-daily-required-title">
                    <Pin size={14} aria-hidden="true" />
                    {en ? 'Daily must-haves' : '每日必須設定'}
                  </span>
                  <span
                    className={`period-daily-required-budget ${requiredMinutes > Number(profile?.time || 30) ? 'is-over' : ''}`}
                    data-testid="daily-required-budget"
                  >
                    {en
                      ? `~${requiredMinutes} / ${profile?.time} min`
                      : `約占 ${requiredMinutes} / ${profile?.time} 分鐘`}
                  </span>
                </div>

                <label className="period-daily-warmup-toggle">
                  <input
                    type="checkbox"
                    data-testid="daily-required-warmup-toggle"
                    checked={dailyRequiredWarmup}
                    disabled={busy}
                    onChange={event => onToggleDailyRequiredWarmup(event.target.checked)}
                  />
                  <span>
                    <strong>{en ? '8-movement dynamic stretch (required warm-up)' : '八段動態拉伸為每日暖身必須'}</strong>
                    <small>
                      {en
                        ? `Auto-locked at the start of every training & recovery day (8 tracked items, ~${warmupCost} min). Uncheck to let AI design custom warm-ups.`
                        : `自動鎖定於每個訓練與恢復日開頭（8 項獨立紀錄，約 ${warmupCost} 分鐘）；取消勾選則由 AI 自由安排暖身。`}
                    </small>
                  </span>
                </label>

                {dailyRequiredWarmup && Number(profile?.time || 30) <= warmupCost + 1 && (
                  <p className="period-daily-required-warn" role="status">
                    {en
                      ? `Your daily limit (${profile?.time} min) is tight for the ~${warmupCost}-min warm-up; short days will automatically switch to a lighter warm-up.`
                      : `目前每日時間上限（${profile?.time} 分鐘）偏短，不足容納約 ${warmupCost} 分鐘的八段拉伸時，系統會自動改為精簡暖身。`}
                  </p>
                )}

                {dailyRequiredIds.length > 0 && (
                  <div className="period-daily-required-chips" data-testid="daily-required-chips">
                    {dailyRequiredIds.map(id => {
                      const unavailable = !Object.hasOwn(aiEligible, id);
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={busy}
                          data-testid={`daily-required-chip-${id}`}
                          className={`period-daily-chip ${unavailable ? 'is-muted' : ''}`}
                          onClick={() => onToggleDailyRequiredExercise(id)}
                          aria-label={en ? `Remove ${exercises[id]?.name || id}` : `移除每日必須 ${exercises[id]?.name || id}`}
                        >
                          <span>{exercises[id]?.name || id}{unavailable ? (en ? ' (ineligible)' : '（目前條件不符）') : ''}</span>
                          <X size={14} aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                )}

                <details className="period-daily-required-picker" data-testid="daily-required-picker">
                  <summary>
                    <Plus size={14} aria-hidden="true" />
                    {en
                      ? `Pin extra daily must-have exercises (${dailyRequiredIds.length}/${MAX_DAILY_REQUIRED})`
                      : `追加其他每日必須動作（選填，${dailyRequiredIds.length}/${MAX_DAILY_REQUIRED}）`}
                  </summary>
                  <div className="period-daily-picker-body">
                    <input
                      type="search"
                      data-testid="daily-required-search"
                      value={requiredQuery}
                      disabled={busy}
                      onChange={event => setRequiredQuery(event.target.value)}
                      placeholder={en ? 'Search eligible exercises (e.g. dead bug, plank, stretch)…' : '搜尋符合資格的動作（例如：死蟲、棒式、前鋸肌、伸展）…'}
                      aria-label={en ? 'Search daily must-have exercises' : '搜尋每日必須動作'}
                    />
                    <div className="period-daily-option-grid">
                      {dailyRequiredOptions.map(([id, ex]) => {
                        const selected = dailyRequiredIds.includes(id);
                        const limitReached = !selected && dailyRequiredIds.length >= MAX_DAILY_REQUIRED;
                        return (
                          <button
                            key={id}
                            type="button"
                            data-testid={`daily-required-option-${id}`}
                            aria-pressed={selected}
                            disabled={busy || limitReached}
                            onClick={() => onToggleDailyRequiredExercise(id)}
                            className={`period-daily-option ${selected ? 'is-selected' : ''}`}
                          >
                            <span>{ex.name}</span>
                            <span className="period-daily-option-badge">
                              {selected ? (en ? 'Pinned' : '已鎖定') : (en ? 'Pin' : '設為必須')}
                            </span>
                          </button>
                        );
                      })}
                      {dailyRequiredOptions.length === 0 && (
                        <p className="text-xs text-slate-500 m-0">
                          {en ? 'No matching eligible exercises found.' : '找不到符合目前器材與健康條件的動作。'}
                        </p>
                      )}
                    </div>
                  </div>
                </details>
              </div>
            </div>
          )}

          {/* Legacy weekly exercise picks: removable chips only if user already has saved selections */}
          {weeklyExerciseIds.length > 0 && (
            <div className="qpf-fixed-section" data-testid="legacy-weekly-choices">
              <p className="qpf-sublabel">
                <span>{en ? 'Pinned weekly movements' : '已指定的每週動作'}</span>
                <span className="qpf-count-pill">{weeklyExerciseIds.length}</span>
              </p>
              <div className="period-daily-required-chips">
                {weeklyExerciseIds.map(id => (
                  <button
                    key={id}
                    type="button"
                    disabled={busy}
                    className="period-daily-chip"
                    onClick={() => onToggleWeekly?.(id)}
                    aria-label={en ? `Remove ${exercises[id]?.name || id}` : `移除已指定動作 ${exercises[id]?.name || id}`}
                  >
                    <span>{exercises[id]?.name || id}</span>
                    <X size={14} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* c) Upcoming Competition Date */}
          <div className="qpf-fixed-section">
            <p className="qpf-sublabel">
              <span>{en ? 'Upcoming competition date (optional)' : '近期比賽日期（選填）'}</span>
            </p>
            <div className="qpf-competition-row">
              <input
                type="date"
                disabled={busy}
                value={context.competitionDate || ''}
                aria-label={en ? 'Upcoming competition date' : '近期比賽日期'}
                onChange={event => updateContext({ competitionDate: event.target.value })}
              />
              {context.competitionDate && (
                <button
                  type="button"
                  className="button-secondary"
                  disabled={busy}
                  onClick={() => updateContext({ competitionDate: '' })}
                >
                  {en ? 'Clear' : '清除'}
                </button>
              )}
            </div>
          </div>

          {/* d) Synced Equipment & Partner (Read-only summary + Library link) */}
          <div className="qpf-fixed-section">
            <div className="qpf-readonly-row">
              <div className="qpf-readonly-copy">
                <strong>{en ? 'Synced equipment & partner' : '已同步動作庫器材與搭檔'}</strong>
                <span>
                  {equipment.length
                    ? equipment.map(item => t(`equipment_${item}`)).join('、')
                    : t('equipment_bodyweight')}
                  {' · '}
                  {context.partnerAvailable
                    ? (en ? 'With partner' : '有搭檔')
                    : (en ? 'Solo' : '單人訓練')}
                </span>
              </div>
              {onOpenLibrary && (
                <button
                  type="button"
                  data-testid="quick-plan-open-library"
                  className="qpf-nav-btn"
                  disabled={busy}
                  onClick={onOpenLibrary}
                >
                  {en ? 'Edit in Library' : '前往動作庫調整'}
                  <ExternalLink size={14} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* e) AI Model & Settings (AI mode only, Read-only summary + Settings link) */}
          {plannerMode === 'ai' && (
            <div className="qpf-fixed-section">
              <div className="qpf-readonly-row">
                <div className="qpf-readonly-copy">
                  <strong>
                    {en ? `AI model: ${activeModelLabel}` : `目前模型：${activeModelLabel}`}
                  </strong>
                  <span>
                    {en
                      ? 'Sends your preferences, eligible exercises, and de-identified 28-day summary to Google Gemini.'
                      : 'AI 排課會傳送本次條件、符合資格的動作清單與近 28 天去識別化訓練摘要至 Google Gemini。'}
                  </span>
                </div>
                {onOpenSettings && (
                  <button
                    type="button"
                    data-testid="quick-plan-open-settings"
                    className="qpf-nav-btn"
                    disabled={busy}
                    onClick={onOpenSettings}
                  >
                    {en ? 'Model & Key Settings' : '前往設定調整模型與金鑰'}
                    <ExternalLink size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </details>

      {/* Visible 1-Click Recovery Banner when healthStatus === 'restricted' */}
      {context.healthStatus === 'restricted' && (
        <div
          data-testid="restricted-health-banner"
          className="qpf-restricted-banner"
          role="status"
        >
          <div className="qpf-restricted-banner-body">
            <AlertTriangle size={18} className="qpf-restricted-banner-icon" aria-hidden="true" />
            <p className="qpf-restricted-banner-text">
              {en
                ? '"Pain / treatment restriction" is active, which heavily limits exercises and volume (and may produce mostly rest days). Clear it if you are ready for normal training.'
                : '目前已啟用「疼痛／治療受限」模式，系統會大幅限制動作與訓練量（可能排出大量休息日）。若已恢復正常，可一鍵解除。'}
            </p>
          </div>
          <button
            type="button"
            data-testid="clear-restricted-health"
            className="qpf-restricted-clear-btn"
            disabled={busy}
            onClick={() => updateContext({ healthStatus: 'unrestricted', healthNotes: '' })}
          >
            {en ? 'Clear restriction' : '解除受限，恢復正常排課'}
          </button>
        </div>
      )}

      {/* Decision 1: Plan Length */}
      <section className="qpf-card" data-testid="quick-plan-range">
        <div className="qpf-card-head">
          <h3 className="qpf-card-title">
            <span className="qpf-step-num" aria-hidden="true">1</span>
            <Calendar size={16} aria-hidden="true" />
            {en ? 'Plan Length' : '規劃期間'}
          </h3>
        </div>

        <div className="qpf-range-row">
          <div className="qpf-pill-group" role="group" aria-label={en ? 'Plan length presets' : '快速選擇天數'}>
            {[7, 14, 28].map(days => (
              <button
                key={days}
                type="button"
                data-testid={`range-preset-${days}`}
                className="qpf-pill"
                aria-pressed={rangeValid && rangeDays === days}
                disabled={busy}
                onClick={() => onChangeRange(presetRangeDates(range?.from, days, today))}
              >
                {days} {en ? 'days' : '天'}
              </button>
            ))}
          </div>
          <button
            type="button"
            data-testid="range-custom-toggle"
            className="qpf-custom-date-toggle"
            aria-expanded={showCustomDates || !rangeValid}
            disabled={busy}
            onClick={() => setShowCustomDates(prev => !prev)}
          >
            {en ? 'Custom dates' : '自訂日期'}
          </button>
        </div>

        {rangeValid ? (
          <div className="qpf-range-meta" role="status">
            <span>
              {formatShortDate(range.from)} – {formatShortDate(range.to)} · {rangeDays} {en ? 'days' : '天'}
            </span>
          </div>
        ) : (
          <p className="qpf-alert" role="alert">
            {en
              ? 'Choose valid dates: start today or later, end on or after start, max 28 days.'
              : '請選擇今天起 1–28 天的有效日期範圍（結束日不可早於開始日）。'}
          </p>
        )}

        {(showCustomDates || !rangeValid) && (
          <div className="qpf-date-inputs">
            <label>
              <span>{en ? 'Start date' : '開始日期'}</span>
              <input
                type="date"
                min={today}
                value={range?.from || ''}
                disabled={busy}
                aria-invalid={!rangeValid}
                onChange={event => onChangeRange({ ...range, from: event.target.value })}
              />
            </label>
            <label>
              <span>{en ? 'End date' : '結束日期'}</span>
              <input
                type="date"
                min={range?.from || today}
                value={range?.to || ''}
                disabled={busy}
                aria-invalid={!rangeValid}
                onChange={event => onChangeRange({ ...range, to: event.target.value })}
              />
            </label>
          </div>
        )}
      </section>

      {/* Decision 2: Time & Focus */}
      <section className="qpf-card" data-testid="quick-plan-focus">
        <div className="qpf-card-head">
          <h3 className="qpf-card-title">
            <span className="qpf-step-num" aria-hidden="true">2</span>
            <Target size={16} aria-hidden="true" />
            {en ? 'Time & Focus' : '每次時間與訓練主軸'}
          </h3>
        </div>

        <div>
          <p className="qpf-sublabel">
            <span>{en ? 'Daily conditioning limit' : '每次體能時間上限'}</span>
          </p>
          <div className="qpf-time-row" role="group" aria-label={en ? 'Daily duration' : '每次時間'}>
            {[15, 20, 30, 45].map(minutes => (
              <button
                key={minutes}
                type="button"
                data-testid={`coach-time-${minutes}`}
                className="qpf-pill"
                aria-pressed={Number(profile?.time) === minutes}
                disabled={busy}
                onClick={() => onUpdateProfile('time', String(minutes))}
              >
                {minutes} {en ? 'min' : '分'}
              </button>
            ))}
            <label className="qpf-custom-time">
              <input
                type="number"
                min="5"
                max="240"
                disabled={busy}
                value={profile?.time ?? ''}
                aria-label={en ? 'Custom minutes' : '自訂分鐘'}
                aria-invalid={!timeValid}
                onChange={event => onUpdateProfile('time', event.target.value)}
              />
              <span>{en ? 'min' : '分'}</span>
            </label>
          </div>
          {!timeValid && (
            <p className="qpf-alert mt-2" role="alert">
              {en ? 'Enter a duration between 5 and 240 minutes.' : '請輸入 5 至 240 分鐘的訓練時間。'}
            </p>
          )}
        </div>

        <div>
          <p className="qpf-sublabel">
            <span>{en ? 'Training focus' : '訓練主軸'}</span>
          </p>
          <div className="qpf-focus-grid" role="group" aria-label={en ? 'Training focus' : '訓練主軸'}>
            {FOCUS_OPTIONS.map(option => {
              const active = (profile?.focus || 'balanced') === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  data-testid={`focus-card-${option.value}`}
                  className="qpf-choice-card"
                  aria-pressed={active}
                  disabled={busy}
                  onClick={() => onUpdateProfile('focus', option.value)}
                >
                  <strong>{en ? option.enTitle : option.zhTitle}</strong>
                  <span>{en ? option.enDesc : option.zhDesc}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="qpf-optional-targets">
          <div className="qpf-optional-toggle-row">
            <button
              type="button"
              data-testid="more-target-regions-toggle"
              className="qpf-more-toggle"
              aria-expanded={showTargetRegions}
              disabled={busy}
              onClick={() => setShowTargetRegions(prev => !prev)}
            >
              <ChevronDown
                size={15}
                style={{ transform: showTargetRegions ? 'rotate(180deg)' : 'none', transition: 'transform 0.16s ease' }}
                aria-hidden="true"
              />
              {en ? '+ Priority areas (optional)' : '＋ 指定加強部位（選填）'}
              {targetRegions.length > 0 && (
                <span className="qpf-count-pill">
                  {en ? `${targetRegions.length} selected` : `已選 ${targetRegions.length} 項`}
                </span>
              )}
            </button>
            {targetRegions.length > 0 && (
              <button
                type="button"
                className="qpf-clear-btn"
                disabled={busy}
                onClick={() => updateContext({ targetRegions: [] })}
              >
                {en ? 'Clear' : '清除'}
              </button>
            )}
          </div>

          {showTargetRegions && (
            <div className="qpf-targets-drawer">
              <div className="qpf-chip-wrap" role="group" aria-label={en ? 'Priority areas' : '想加強部位'}>
                {QUICK_TARGET_REGIONS.map(region => {
                  const selected = targetRegions.includes(region);
                  return (
                    <button
                      key={region}
                      type="button"
                      data-target-region={region}
                      className="qpf-chip"
                      aria-pressed={selected}
                      disabled={busy}
                      onClick={() => toggleTargetRegion(region)}
                    >
                      {t(`targetRegions_${region}`)}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Decision 3: Block Intensity & Pacing */}
      <section className="qpf-card" data-testid="quick-plan-body">
        <div className="qpf-card-head">
          <h3 className="qpf-card-title">
            <span className="qpf-step-num" aria-hidden="true">3</span>
            <HeartPulse size={16} aria-hidden="true" />
            {en ? 'Block Intensity & Pacing' : '本段課表強度節奏'}
          </h3>
        </div>

        <div className="qpf-mood-grid" role="group" aria-label={en ? 'Block intensity and pacing' : '本段課表強度節奏'}>
          {BODY_MOOD_OPTIONS.map(option => {
            const active = bodyMood === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-testid={`body-mood-${option.value}`}
                className={`qpf-mood-card ${option.value === 'care' ? 'is-care' : ''}`}
                aria-pressed={active}
                disabled={busy}
                onClick={() => updateContext(prev => applyBodyMood(prev, option.value))}
              >
                <strong>{en ? option.enTitle : option.zhTitle}</strong>
                <span>{en ? option.enDesc : option.zhDesc}</span>
              </button>
            );
          })}
        </div>

        <p className="qpf-pacing-note">
          {en
            ? 'Planning focuses on your block goals. If you feel tired on a specific day, adjust just that day via Today → Daily Readiness.'
            : '排課以達成長期目標為主；單日若臨時疲勞或沒睡好，可在「今天 → 今日狀態」即時微調當天課表。'}
        </p>

        {bodyMood !== 'normal' && (
          <div className="qpf-body-details">
            <div>
              <p className="qpf-sublabel">
                <span>
                  {en
                    ? `Areas needing care (optional, max ${MAX_CARE_REGIONS})`
                    : `需要照顧的部位（選填，最多 ${MAX_CARE_REGIONS} 項）`}
                </span>
                {careRegions.length > 0 && (
                  <span className="qpf-count-pill">
                    {careRegions.length}/{MAX_CARE_REGIONS}
                  </span>
                )}
              </p>
              <div className="qpf-chip-wrap" role="group" aria-label={en ? 'Areas needing care' : '需要照顧的部位'}>
                {CARE_REGIONS.map(item => {
                  const selected = careRegions.includes(item.id);
                  const disabled = busy || (!selected && careRegions.length >= MAX_CARE_REGIONS);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`care-region-${item.id}`}
                      className="qpf-chip"
                      aria-pressed={selected}
                      disabled={disabled}
                      onClick={() => updateContext(prev => toggleCareRegion(prev, item.id, bodyMood))}
                    >
                      {en ? item.en : item.zh}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="qpf-status-hint" role="status">
              {bodyMood === 'care'
                ? (en
                  ? 'Protective mode active: avoiding heavy load & high impact, prioritizing safe mobility and joint stability.'
                  : '將採保守防護模式，避開高衝擊與高負荷動作，優先安排安全活動度與關節穩定。')
                : (en
                  ? 'Recovery-aware mode: moderating main strength volume and pairing extra mobility for tight areas.'
                  : '將適度減量主項負荷，並優先補足緊繃部位的活動度與恢復伸展。')}
            </p>
          </div>
        )}
      </section>

      {/* Decision 4: Note for AI Coach (AI mode only) */}
      {plannerMode === 'ai' && (
        <section className="qpf-card" data-testid="quick-plan-note">
          <div className="qpf-card-head">
            <h3 className="qpf-card-title">
              <span className="qpf-step-num" aria-hidden="true">4</span>
              <MessageSquare size={16} aria-hidden="true" />
              {en ? 'Note for AI Coach (Optional)' : '給 AI 教練的補充（選填）'}
            </h3>
          </div>

          <textarea
            data-testid="quick-plan-message"
            className="qpf-textarea"
            rows={2}
            maxLength={2000}
            disabled={busy}
            value={message}
            onChange={event => onChangeMessage(event.target.value)}
            placeholder={en
              ? 'e.g. Want more explosive footwork, shoulder feels slightly tight...'
              : '例如：想加強下肢爆發、肩膀微緊少過頭推、這週想輕鬆一點…'}
            aria-label={en ? 'Note for AI Coach' : '給 AI 教練的補充'}
          />

          <div className="qpf-quick-chips" role="group" aria-label={en ? 'Quick note suggestions' : '快速填入建議'}>
            {(en ? QUICK_NOTE_CHIPS.en : QUICK_NOTE_CHIPS.zh).map(phrase => {
              const active = String(message || '').includes(phrase);
              return (
                <button
                  key={phrase}
                  type="button"
                  className="qpf-quick-chip"
                  aria-pressed={active}
                  disabled={busy}
                  onClick={() => toggleQuickNote(phrase)}
                >
                  {phrase}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Bottom In-Flow Submit Bar */}
      <div className="quick-plan-submit-bar">
        <p className="qpf-submit-summary" role="status">{submitSummary}</p>
        <button
          type="submit"
          data-testid="plan-preview-create"
          className="qpf-submit-btn"
          disabled={busy || !rangeValid || !timeValid}
        >
          {busy ? (
            <>
              <Loader2 className="animate-spin" size={17} aria-hidden="true" />
              {plannerMode === 'ai'
                ? (en ? 'AI Coach is planning…' : 'AI 教練排課中…')
                : (en ? 'Generating preview…' : '產生課表預覽中…')}
            </>
          ) : (
            <>
              {plannerMode === 'ai'
                ? <Sparkles size={17} aria-hidden="true" />
                : <ArrowRight size={17} aria-hidden="true" />}
              {plannerMode === 'ai'
                ? (en ? 'Generate AI Plan Preview' : '產生 AI 課表預覽')
                : (en ? 'Generate Free Plan Preview' : '產生免費課表預覽')}
            </>
          )}
        </button>
        <p className="qpf-submit-footnote">
          {en
            ? 'Review the full schedule before applying. Completed or logged dates are never overwritten.'
            : '預覽確認後才會套用至課表，已完成或有紀錄的日期會完整保留。'}
        </p>
      </div>
    </form>
  );
}
