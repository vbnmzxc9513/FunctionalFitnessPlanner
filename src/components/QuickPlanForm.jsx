import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Crown,
  HeartPulse,
  KeyRound,
  Loader2,
  MessageSquare,
  Pin,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import WeeklyExerciseChoices from './WeeklyExerciseChoices.jsx';
import { enumeratePeriodDates, normalizePlanningRange } from '../domain/periodPlanning.js';
import {
  BASIC_TARGET_REGIONS,
  MAX_TARGET_REGIONS,
  QUICK_TARGET_REGIONS,
  SORENESS_REGIONS,
  STIFFNESS_REGIONS,
  TARGET_GROUPS,
} from '../domain/trainingPreferences.js';
import { EQUIPMENT } from '../domain/exerciseCatalog.js';
import { MAX_DAILY_REQUIRED } from '../domain/planning.js';
import { DAILY_WARMUP_IDS } from '../domain/quickWorkouts.js';
import {
  applyBodyMood,
  deriveBodyMood,
  presetRangeDates,
  summarizeAdvancedSettings,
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
    zhTitle: '狀態良好',
    zhDesc: '按目標正常排課',
    enTitle: 'Feeling good',
    enDesc: 'Train as planned',
  },
  {
    value: 'tired',
    zhTitle: '有點累',
    zhDesc: '適度減量、加強恢復',
    enTitle: 'A bit tired',
    enDesc: 'Lighter load, more recovery',
  },
  {
    value: 'care',
    zhTitle: '有不適／緊繃',
    zhDesc: '保守防護、避開高負荷',
    enTitle: 'Sore / tight',
    enDesc: 'Protective, avoid heavy load',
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
    '週末有比賽，賽前減量',
    '這週輕鬆練、多伸展',
  ],
  en: [
    'More lower-body power',
    'Shoulder feels tight, avoid overhead',
    'Match this weekend, taper load',
    'Keep it light with extra mobility',
  ],
};

function formatShortDate(date) {
  if (!date || date.length < 10) return '';
  return `${date.slice(5, 7)}/${date.slice(8, 10)}`;
}

function maskKey(key) {
  const trimmed = String(key || '').trim();
  if (trimmed.length <= 8) return '••••';
  return `${trimmed.slice(0, 4)}…${trimmed.slice(-4)}`;
}

export default function QuickPlanForm({
  range,
  onChangeRange,
  today,
  lang = 'zh',
  t,
  exercises = {},
  available = {},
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
  const stiffnessRegions = Array.isArray(context.stiffnessRegions) ? context.stiffnessRegions : [];
  const sorenessRegions = Array.isArray(context.sorenessRegions) ? context.sorenessRegions : [];
  const equipment = Array.isArray(context.equipment) ? context.equipment : [];
  const rawWeeklyIds = rawContext?.weeklyExerciseIds;
  const weeklyExerciseIds = Array.isArray(rawWeeklyIds) ? rawWeeklyIds : [];

  const [showCustomDates, setShowCustomDates] = useState(false);
  const [showMoreTargets, setShowMoreTargets] = useState(false);
  const [showEquipmentEditor, setShowEquipmentEditor] = useState(false);
  const [inlineKeyInput, setInlineKeyInput] = useState('');
  const [showKeyEditor, setShowKeyEditor] = useState(false);
  const [requiredQuery, setRequiredQuery] = useState('');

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

  const detailedSelectedCount = targetRegions.filter(
    region => !QUICK_TARGET_REGIONS.includes(region),
  ).length;

  const extraTargetGroups = useMemo(() => {
    const quickSet = new Set(QUICK_TARGET_REGIONS);
    const upperExtra = TARGET_GROUPS.find(g => g.key === 'upper')?.regions.filter(r => !quickSet.has(r)) || [];
    const lowerExtra = TARGET_GROUPS.find(g => g.key === 'lower')?.regions.filter(r => !quickSet.has(r)) || [];
    const broadExtra = BASIC_TARGET_REGIONS.filter(r => !quickSet.has(r));
    return [
      { key: 'upper', title: t('targetGroup_upper'), regions: upperExtra },
      { key: 'lower', title: t('targetGroup_lower'), regions: lowerExtra },
      { key: 'broad', title: en ? 'Overall & stamina' : '整體肌群與體能', regions: broadExtra },
    ].filter(group => group.regions.length > 0);
  }, [en, t]);

  const advancedChips = useMemo(
    () => summarizeAdvancedSettings({
      context: rawContext || {},
      plannerMode,
      dailyRequiredWarmup,
      dailyRequiredIds,
      lang,
    }),
    [rawContext, plannerMode, dailyRequiredWarmup, dailyRequiredIds, lang],
  );

  const dailyRequiredOptions = useMemo(() => {
    const lockedSet = new Set(DAILY_WARMUP_IDS);
    const weeklySet = new Set(Array.isArray(rawWeeklyIds) ? rawWeeklyIds : []);
    const q = requiredQuery.trim().toLowerCase();
    const entries = Object.entries(aiEligible)
      .filter(([id, ex]) => !ex.legacySequence && ex.active !== false && !ex.deleted && !(dailyRequiredWarmup && lockedSet.has(id)))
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

  const toggleRegion = (field, region, max) => {
    updateContext(previous => {
      const current = Array.isArray(previous[field]) ? previous[field] : [];
      const exists = current.includes(region);
      if (!exists && current.length >= max) return previous;
      const next = exists ? current.filter(item => item !== region) : [...current, region];
      if (field === 'sorenessRegions') {
        return {
          ...previous,
          sorenessRegions: next,
          sorenessImpact: next.length ? (bodyMood === 'care' ? 'limited' : 'mild') : 'unknown',
        };
      }
      return { ...previous, [field]: next };
    });
  };

  const toggleEquipment = item => {
    updateContext(previous => {
      const current = Array.isArray(previous.equipment) ? previous.equipment : [];
      const next = current.includes(item)
        ? current.filter(eq => eq !== item)
        : [...current, item];
      return { ...previous, equipment: next };
    });
  };

  const handleMessageChange = nextValue => {
    onChangeMessage(nextValue);
    if (plannerMode === 'template') {
      onUpdateProfile('goal', nextValue.slice(0, 300));
    }
  };

  const toggleQuickNote = phrase => {
    const current = String(message || '').trim();
    const sep = en ? '; ' : '、';
    if (current.includes(phrase)) {
      const parts = current
        .split(/[、;；\n]+/)
        .map(part => part.trim())
        .filter(part => part && part !== phrase);
      handleMessageChange(parts.join(sep));
    } else {
      handleMessageChange(current ? `${current}${sep}${phrase}` : phrase);
    }
  };

  const handleSaveInlineKey = () => {
    const trimmed = inlineKeyInput.trim();
    if (!trimmed) return;
    const saved = onSaveKey?.(trimmed);
    if (saved !== false) {
      setInlineKeyInput('');
      setShowKeyEditor(false);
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
      {/* Compact Engine Switch Bar */}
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
          usingMemberProxy ? (
            <div className="qpf-auth-strip">
              <span className="qpf-auth-badge" data-testid="ai-member-badge">
                <Crown size={14} aria-hidden="true" />
                {en ? 'Member Cloud AI Active · No API Key Needed' : '會員專屬雲端 AI 已啟用 · 免填 API Key'}
              </span>
            </div>
          ) : apiKey && !showKeyEditor ? (
            <div className="qpf-auth-strip">
              <span className="qpf-auth-badge" data-testid="period-byok-ready">
                <KeyRound size={14} aria-hidden="true" />
                {en
                  ? `Saved browser key (${maskKey(apiKey)})`
                  : `已連結本機 API Key（${maskKey(apiKey)}）`}
              </span>
              <button
                type="button"
                className="qpf-inline-link"
                disabled={busy}
                onClick={() => setShowKeyEditor(true)}
              >
                {en ? 'Change key' : '更換金鑰'}
              </button>
            </div>
          ) : (
            <div className="qpf-auth-inline-box" data-testid="period-inline-key-box">
              <p className="qpf-auth-hint">
                {en
                  ? 'Paste your Google AI Studio API Key (stored only in this browser).'
                  : '貼上 Google AI Studio API Key（僅保存在此瀏覽器，不上傳資料庫）。'}
                {!uid && onSignIn && (
                  <>
                    {' '}
                    <button type="button" className="qpf-inline-link" onClick={onSignIn}>
                      {en ? 'Active member? Sign in' : '已是會員？前往登入'}
                    </button>
                  </>
                )}
              </p>
              <div className="period-ai-key-row">
                <input
                  type="password"
                  data-testid="period-inline-key-input"
                  value={inlineKeyInput}
                  disabled={busy}
                  onChange={event => setInlineKeyInput(event.target.value)}
                  placeholder={en ? 'AIza... Google API Key' : '貼上 AIza... Google API Key'}
                  aria-label="Google API Key"
                />
                <button
                  type="button"
                  data-testid="period-inline-key-save"
                  className="qpf-key-save-btn"
                  disabled={busy || !inlineKeyInput.trim()}
                  onClick={handleSaveInlineKey}
                >
                  {en ? 'Save key' : '儲存金鑰'}
                </button>
                {apiKey && (
                  <button
                    type="button"
                    className="button-secondary"
                    disabled={busy}
                    onClick={() => setShowKeyEditor(false)}
                  >
                    {en ? 'Cancel' : '取消'}
                  </button>
                )}
              </div>
            </div>
          )
        )}
      </section>

      {/* Card 1: Dates & Weekly Schedule */}
      <section className="qpf-card" data-testid="quick-plan-schedule">
        <div className="qpf-card-head">
          <h3 className="qpf-card-title">
            <Calendar size={16} aria-hidden="true" />
            {en ? 'Dates & Weekly Schedule' : '規劃期間與每週排程'}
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

        <div className="qpf-week-block">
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
      </section>

      {/* Card 2: Session Time & Focus */}
      <section className="qpf-card" data-testid="quick-plan-focus">
        <div className="qpf-card-head">
          <h3 className="qpf-card-title">
            <Target size={16} aria-hidden="true" />
            {en ? 'Session Time & Focus' : '每次時間與訓練重點'}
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
            <span>{en ? 'Training focus' : '訓練重點'}</span>
          </p>
          <div className="qpf-focus-grid" role="group" aria-label={en ? 'Training focus' : '訓練重點'}>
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

        <div>
          <p className="qpf-sublabel">
            <span>{en ? 'Priority areas (optional, multi-select)' : '想加強部位（選填，可複選）'}</span>
            {targetRegions.length > 0 && (
              <span className="inline-flex items-center gap-2">
                <span className="qpf-count-pill">
                  {en ? `${targetRegions.length} selected` : `已選 ${targetRegions.length} 項`}
                </span>
                <button
                  type="button"
                  className="qpf-inline-link"
                  disabled={busy}
                  onClick={() => updateContext({ targetRegions: [] })}
                >
                  {en ? 'Clear' : '清除'}
                </button>
              </span>
            )}
          </p>
          <p className="text-xs text-slate-500 mt-0 mb-2 leading-relaxed">
            {en
              ? 'Select as many as you like — Coach will prioritize and rotate them based on your recent progress, body metrics, and recovery status.'
              : '可自由複選多個部位；教練會綜合你的近期進度、體態與身體狀態做取捨與輪替，不會硬塞超時。'}
          </p>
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
                  onClick={() => toggleRegion('targetRegions', region, MAX_TARGET_REGIONS)}
                >
                  {t(`targetRegions_${region}`)}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="more-target-regions-toggle"
            className="qpf-more-toggle"
            aria-expanded={showMoreTargets}
            disabled={busy}
            onClick={() => setShowMoreTargets(prev => !prev)}
          >
            <ChevronDown
              size={15}
              style={{ transform: showMoreTargets ? 'rotate(180deg)' : 'none', transition: 'transform 0.16s ease' }}
              aria-hidden="true"
            />
            {en ? 'More specific & badminton areas' : '更多羽球細分與功能部位'}
            {detailedSelectedCount > 0 && ` (${detailedSelectedCount})`}
          </button>

          {showMoreTargets && (
            <div className="qpf-subtargets">
              {extraTargetGroups.map(group => (
                <div key={group.key}>
                  <p className="qpf-subtarget-group-title">{group.title}</p>
                  <div className="qpf-chip-wrap">
                    {group.regions.map(region => {
                      const selected = targetRegions.includes(region);
                      return (
                        <button
                          key={region}
                          type="button"
                          data-target-region={region}
                          className="qpf-chip"
                          aria-pressed={selected}
                          disabled={busy}
                          onClick={() => toggleRegion('targetRegions', region, MAX_TARGET_REGIONS)}
                        >
                          {t(`targetRegions_${region}`)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Card 3: Recent Body Status */}
      <section className="qpf-card" data-testid="quick-plan-body">
        <div className="qpf-card-head">
          <h3 className="qpf-card-title">
            <HeartPulse size={16} aria-hidden="true" />
            {en ? 'Recent Body Status' : '最近身體狀態'}
          </h3>
        </div>

        <div className="qpf-mood-grid" role="group" aria-label={en ? 'Recent body status' : '最近身體狀態'}>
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

        {bodyMood !== 'normal' && (
          <div className="qpf-body-details">
            <div>
              <p className="qpf-sublabel">
                <span>{en ? 'Tight areas (max 2)' : '緊繃部位（選填，最多 2 項）'}</span>
              </p>
              <div className="qpf-chip-wrap" role="group" aria-label={en ? 'Tight areas' : '緊繃部位'}>
                {STIFFNESS_REGIONS.map(region => {
                  const selected = stiffnessRegions.includes(region);
                  const disabled = busy || (!selected && stiffnessRegions.length >= 2);
                  return (
                    <button
                      key={region}
                      type="button"
                      className="qpf-chip"
                      aria-pressed={selected}
                      disabled={disabled}
                      onClick={() => toggleRegion('stiffnessRegions', region, 2)}
                    >
                      {t(`stiffnessRegions_${region}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="qpf-sublabel">
                <span>{en ? 'Sore areas (max 2)' : '痠痛部位（選填，最多 2 項）'}</span>
              </p>
              <div className="qpf-chip-wrap" role="group" aria-label={en ? 'Sore areas' : '痠痛部位'}>
                {SORENESS_REGIONS.map(region => {
                  const selected = sorenessRegions.includes(region);
                  const disabled = busy || (!selected && sorenessRegions.length >= 2);
                  return (
                    <button
                      key={region}
                      type="button"
                      className="qpf-chip"
                      aria-pressed={selected}
                      disabled={disabled}
                      onClick={() => toggleRegion('sorenessRegions', region, 2)}
                    >
                      {t(`sorenessRegions_${region}`)}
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

      {/* Card 4: Note for Coach */}
      <section className="qpf-card" data-testid="quick-plan-note">
        <div className="qpf-card-head">
          <h3 className="qpf-card-title">
            <MessageSquare size={16} aria-hidden="true" />
            {en ? 'Note for Coach (Optional)' : '想跟教練說的話（選填）'}
          </h3>
        </div>

        <textarea
          data-testid="quick-plan-message"
          className="qpf-textarea"
          rows={2}
          maxLength={2000}
          disabled={busy}
          value={message}
          onChange={event => handleMessageChange(event.target.value)}
          placeholder={en
            ? 'e.g. Want more explosive footwork, shoulder feels slightly tight...'
            : '例如：想加強下肢爆發、肩膀微緊少過頭推、這週想輕鬆一點…'}
          aria-label={en ? 'Note for Coach' : '想跟教練說的話'}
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

      {/* Card 5: Advanced Customization (collapsed by default) */}
      <details className="qpf-advanced" data-testid="quick-plan-advanced">
        <summary>
          <div className="qpf-advanced-head">
            <span className="qpf-advanced-title">
              <SlidersHorizontal size={15} aria-hidden="true" />
              {en ? 'Advanced customization' : '進階客製'}
            </span>
            <ChevronDown size={17} className="qpf-advanced-chevron" aria-hidden="true" />
          </div>
          <div className="qpf-advanced-chips">
            {advancedChips.map(chip => (
              <span key={chip} className="qpf-summary-chip">{chip}</span>
            ))}
          </div>
        </summary>

        <div className="qpf-advanced-body">
          {/* 1. Daily Must-Haves (AI mode) */}
          {plannerMode === 'ai' && (
            <div className="qpf-adv-section">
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

          {/* 2. Weekly Exercise Choices */}
          <div className="qpf-adv-section">
            <details data-testid="coach-exercise-options" className="qpf-subdetails">
              <summary>
                <span>{en ? 'Specific movements to include' : '本週指定想排入的動作'}</span>
                <span className={`qpf-count-pill ${weeklyExerciseIds.length ? '' : 'is-muted'}`}>
                  {weeklyExerciseIds.length
                    ? (en ? `${weeklyExerciseIds.length} selected` : `已選 ${weeklyExerciseIds.length} 項`)
                    : (en ? 'Optional' : '選填')}
                </span>
              </summary>
              <div className="qpf-subdetails-body">
                <WeeklyExerciseChoices
                  t={t}
                  lang={lang}
                  context={context}
                  focus={profile?.focus || 'balanced'}
                  exercises={exercises}
                  available={available}
                  onToggle={onToggleWeekly}
                  disabled={busy}
                />
              </div>
            </details>
          </div>

          {/* 3. Upcoming Competition Date */}
          <div className="qpf-adv-section">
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

          {/* 4. Synced Library Equipment & Partner */}
          <div className="qpf-adv-section">
            <div className="qpf-equipment-summary">
              <span>
                <strong>{en ? 'Synced equipment:' : '已同步動作庫器材：'}</strong>{' '}
                {equipment.length
                  ? equipment.map(item => t(`equipment_${item}`)).join('、')
                  : t('equipment_bodyweight')}
                {' · '}
                {context.partnerAvailable
                  ? (en ? 'With partner' : '有搭檔')
                  : (en ? 'Solo' : '單人訓練')}
              </span>
              <button
                type="button"
                className="qpf-inline-link"
                disabled={busy}
                onClick={() => setShowEquipmentEditor(prev => !prev)}
              >
                {showEquipmentEditor
                  ? (en ? 'Done' : '收起')
                  : (en ? 'Edit equipment' : '調整器材與搭檔')}
              </button>
            </div>
            {showEquipmentEditor && (
              <div className="space-y-3">
                <div className="qpf-equipment-grid">
                  {EQUIPMENT.map(item => {
                    const checked = equipment.includes(item);
                    return (
                      <label
                        key={item}
                        className={`qpf-equipment-item ${checked ? 'is-checked' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={busy}
                          onChange={() => toggleEquipment(item)}
                        />
                        <span>{t(`equipment_${item}`)}</span>
                      </label>
                    );
                  })}
                </div>
                <label className="flex items-center gap-2 text-sm min-h-11 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={context.partnerAvailable === true}
                    disabled={busy}
                    onChange={event => updateContext({ partnerAvailable: event.target.checked })}
                  />
                  <span>{t('partnerAvailableLabel')}</span>
                </label>
                <p className="text-xs text-slate-500 m-0">
                  {en
                    ? 'Changes here automatically sync with your Library equipment settings. Bodyweight is always available.'
                    : '此處調整會與動作庫的器材設定自動同步；徒手動作永遠可用。'}
                </p>
              </div>
            )}
          </div>

          {/* 5. AI Model & Key Advanced Options */}
          {plannerMode === 'ai' && (
            <div className="qpf-adv-section">
              <p className="qpf-sublabel">
                <span>{en ? 'AI model & key options' : 'AI 模型與金鑰進階選項'}</span>
              </p>
              <div className="qpf-model-row">
                <label className="text-xs flex items-center gap-2 font-medium">
                  <span>{en ? 'Model' : '模型'}</span>
                  <select
                    data-testid="period-ai-model"
                    disabled={busy}
                    value={model}
                    onChange={event => onSelectModel?.(event.target.value)}
                  >
                    {availableModels.map(item => (
                      <option key={item.id} value={item.id}>{item.label}</option>
                    ))}
                  </select>
                </label>
                {aiMember?.active && (
                  <label className="text-xs flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferOwnKey}
                      disabled={busy}
                      onChange={event => onTogglePreferOwnKey?.(event.target.checked)}
                    />
                    <span>{en ? 'Use my own API key instead' : '改用我自己本機的 Google API Key'}</span>
                  </label>
                )}
              </div>
              <p className="text-xs text-slate-500 m-0">
                {en
                  ? 'AI planning sends your preferences, eligible exercise list and de-identified 28-day training summary to Google Gemini.'
                  : 'AI 排課會將本次條件、符合資格的動作清單與近 28 天去識別化訓練摘要傳送至 Google Gemini。'}
              </p>
            </div>
          )}
        </div>
      </details>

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
