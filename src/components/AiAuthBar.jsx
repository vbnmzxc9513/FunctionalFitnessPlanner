import { useRef, useState } from 'react';
import { Crown, KeyRound } from 'lucide-react';
import { DEFAULT_AI_MODELS, maskApiKey } from '../domain/aiErrors.js';

/**
 * Shared AI authentication bar used by both the Auto-Plan form (`variant="planner"`)
 * and the AI Coach drawer (`variant="coach"`).
 *
 * Preserves existing blue brand tokens, 320px overflow safety, and per-surface
 * `data-testid` contracts via `testIdPrefix` (and optional `testIds` overrides).
 */
export default function AiAuthBar({
  variant = 'planner',
  testIdPrefix,
  testIds = {},
  lang = 'zh',
  uid = null,
  apiKey = '',
  onSaveKey,
  onClearKey,
  onSignIn,
  aiMember = { active: false, loaded: true },
  usingMemberProxy,
  preferOwnKey = false,
  onTogglePreferOwnKey,
  model = DEFAULT_AI_MODELS[0].id,
  models = DEFAULT_AI_MODELS,
  onSelectModel,
  showModelControls = false,
  busy = false,
  keyInputRef,
  className = '',
}) {
  const en = lang === 'en';
  const isCoach = variant === 'coach';
  const prefix = testIdPrefix || (isCoach ? 'coach' : 'period');
  const resolvedTestIds = {
    container: isCoach ? `${prefix}-auth-status` : undefined,
    memberBadge: prefix === 'period' ? 'ai-member-badge' : `${prefix}-member-badge`,
    byokReady: `${prefix}-byok-ready`,
    inlineKeyBox: `${prefix}-inline-key-box`,
    inlineKeyInput: `${prefix}-inline-key-input`,
    inlineKeySave: `${prefix}-inline-key-save`,
    clearKey: `${prefix}-clear-key`,
    modelSelect: prefix === 'period' ? 'period-ai-model' : `${prefix}-model-select`,
    ...testIds,
  };

  const internalInputRef = useRef(null);
  const inputRef = keyInputRef || internalInputRef;

  const [inlineKeyInput, setInlineKeyInput] = useState('');
  const [showKeyEditor, setShowKeyEditor] = useState(false);

  const memberActive = Boolean(aiMember?.active);
  const isUsingMemberProxy = usingMemberProxy ?? (memberActive && !preferOwnKey);
  const hasSavedKey = Boolean(String(apiKey || '').trim());
  const maskedKey = maskApiKey(apiKey);

  const resolvedModels = isUsingMemberProxy
    ? DEFAULT_AI_MODELS
    : (Array.isArray(models) && models.length > 0 ? models : DEFAULT_AI_MODELS);
  const activeModel = resolvedModels.some(item => item.id === model)
    ? model
    : resolvedModels[0].id;

  const handleSaveInlineKey = () => {
    const trimmed = inlineKeyInput.trim();
    if (!trimmed || busy) return;
    const saved = onSaveKey?.(trimmed);
    if (saved !== false) {
      setInlineKeyInput('');
      setShowKeyEditor(false);
    }
  };

  const handleOpenKeyEditor = () => {
    setInlineKeyInput('');
    setShowKeyEditor(true);
    requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
  };

  const handleCancelKeyEditor = () => {
    setInlineKeyInput('');
    setShowKeyEditor(false);
  };

  const handleClearSavedKey = () => {
    if (busy) return;
    onClearKey?.();
    setInlineKeyInput('');
    setShowKeyEditor(false);
  };

  const handleKeyInputKeyDown = event => {
    if (event.key === 'Enter' && !event.nativeEvent?.isComposing) {
      event.preventDefault();
      handleSaveInlineKey();
    }
  };

  const renderModelSelect = () => (
    <select
      data-testid={resolvedTestIds.modelSelect}
      aria-label={en ? 'AI model' : 'AI 模型'}
      disabled={busy}
      value={activeModel}
      onChange={event => onSelectModel?.(event.target.value)}
    >
      {resolvedModels.map(item => (
        <option key={item.id} value={item.id}>{item.label}</option>
      ))}
    </select>
  );

  if (isCoach) {
    return (
      <section
        className={`ai-coach-auth ${className}`.trim()}
        data-testid={resolvedTestIds.container}
      >
        {memberActive && (
          <>
            <span className="ai-coach-member-badge" data-testid={resolvedTestIds.memberBadge}>
              <Crown size={14} aria-hidden="true" />
              {en ? 'Member Cloud AI Active · No API Key Needed' : '會員專屬雲端 AI 已啟用 · 免填 API Key'}
            </span>
            {showModelControls && (
              <div className="ai-coach-auth-row">
                {isUsingMemberProxy && onSelectModel && renderModelSelect()}
                {onTogglePreferOwnKey && (
                  <label className="ai-coach-checkbox">
                    <input
                      type="checkbox"
                      checked={preferOwnKey}
                      disabled={busy}
                      onChange={event => onTogglePreferOwnKey(event.target.checked)}
                    />
                    <span>{en ? 'Use my own API key' : '改用本機 API Key'}</span>
                  </label>
                )}
              </div>
            )}
          </>
        )}

        {!isUsingMemberProxy && (
          hasSavedKey && !showKeyEditor ? (
            <div className="ai-coach-auth-row" data-testid={resolvedTestIds.byokReady}>
              <span className="ai-coach-byok-ready">
                <KeyRound size={14} aria-hidden="true" />
                {en
                  ? `Saved browser key (${maskedKey})`
                  : `使用本機已存 API Key（${maskedKey}）`}
              </span>
              {showModelControls && onSelectModel && renderModelSelect()}
              <button
                type="button"
                className="text-link text-xs min-h-11"
                disabled={busy}
                onClick={handleOpenKeyEditor}
              >
                {en ? 'Change key' : '更換金鑰'}
              </button>
              {onClearKey && (
                <button
                  type="button"
                  data-testid={resolvedTestIds.clearKey}
                  className="text-link text-xs min-h-11"
                  disabled={busy}
                  onClick={handleClearSavedKey}
                >
                  {en ? 'Clear key' : '清除金鑰'}
                </button>
              )}
            </div>
          ) : (
            <div className="ai-coach-key-form" data-testid={resolvedTestIds.inlineKeyBox}>
              <p className="ai-coach-key-hint">
                {en
                  ? 'Paste your Google AI Studio API Key (stored only in this browser, never sent to Firestore).'
                  : '貼上你的 Google AI Studio API Key（僅存於此瀏覽器，不會上傳雲端資料庫）。'}
                {!uid && onSignIn && (
                  <>
                    {' '}
                    <button
                      type="button"
                      className="text-link text-xs"
                      disabled={busy}
                      onClick={onSignIn}
                    >
                      {en ? 'Member? Sign in' : '已是會員？前往登入'}
                    </button>
                  </>
                )}
              </p>
              <div className="ai-coach-key-row">
                <input
                  ref={inputRef}
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  data-testid={resolvedTestIds.inlineKeyInput}
                  value={inlineKeyInput}
                  disabled={busy}
                  onChange={event => setInlineKeyInput(event.target.value)}
                  onKeyDown={handleKeyInputKeyDown}
                  placeholder={en ? 'AIza... Google API Key' : '貼上 AIza... Google API Key'}
                  aria-label="Google API Key"
                />
                <button
                  type="button"
                  data-testid={resolvedTestIds.inlineKeySave}
                  className="button-primary"
                  disabled={busy || !inlineKeyInput.trim()}
                  onClick={handleSaveInlineKey}
                >
                  {en ? 'Save key' : '儲存金鑰'}
                </button>
                {hasSavedKey && (
                  <button
                    type="button"
                    className="button-secondary"
                    disabled={busy}
                    onClick={handleCancelKeyEditor}
                  >
                    {en ? 'Cancel' : '取消'}
                  </button>
                )}
              </div>
            </div>
          )
        )}
      </section>
    );
  }

  return (
    <div
      className={`min-w-0 max-w-full ${className}`.trim()}
      data-testid={resolvedTestIds.container}
    >
      {isUsingMemberProxy ? (
        <div className="qpf-auth-strip">
          <span className="qpf-auth-badge" data-testid={resolvedTestIds.memberBadge}>
            <Crown size={14} aria-hidden="true" />
            {en ? 'Member Cloud AI Active · No API Key Needed' : '會員專屬雲端 AI 已啟用 · 免填 API Key'}
          </span>
          {showModelControls && (
            <div className="qpf-model-row">
              {onSelectModel && renderModelSelect()}
              {onTogglePreferOwnKey && (
                <label className="text-xs flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferOwnKey}
                    disabled={busy}
                    onChange={event => onTogglePreferOwnKey(event.target.checked)}
                  />
                  <span>{en ? 'Use my own API key instead' : '改用我自己本機的 Google API Key'}</span>
                </label>
              )}
            </div>
          )}
        </div>
      ) : hasSavedKey && !showKeyEditor ? (
        <div className="qpf-auth-strip">
          <span className="qpf-auth-badge" data-testid={resolvedTestIds.byokReady}>
            <KeyRound size={14} aria-hidden="true" />
            {en
              ? `Saved browser key (${maskedKey})`
              : `已連結本機 API Key（${maskedKey}）`}
          </span>
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            {showModelControls && onSelectModel && renderModelSelect()}
            {showModelControls && memberActive && onTogglePreferOwnKey && (
              <label className="text-xs flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferOwnKey}
                  disabled={busy}
                  onChange={event => onTogglePreferOwnKey(event.target.checked)}
                />
                <span>{en ? 'Use my own API key instead' : '改用我自己本機的 Google API Key'}</span>
              </label>
            )}
            <button
              type="button"
              className="qpf-inline-link"
              disabled={busy}
              onClick={handleOpenKeyEditor}
            >
              {en ? 'Change key' : '更換金鑰'}
            </button>
            {onClearKey && (
              <button
                type="button"
                data-testid={resolvedTestIds.clearKey}
                className="qpf-inline-link"
                disabled={busy}
                onClick={handleClearSavedKey}
              >
                {en ? 'Clear key' : '清除金鑰'}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="qpf-auth-inline-box" data-testid={resolvedTestIds.inlineKeyBox}>
          {showModelControls && memberActive && onTogglePreferOwnKey && (
            <div className="qpf-model-row">
              <label className="text-xs flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferOwnKey}
                  disabled={busy}
                  onChange={event => onTogglePreferOwnKey(event.target.checked)}
                />
                <span>{en ? 'Use my own API key instead' : '改用我自己本機的 Google API Key'}</span>
              </label>
            </div>
          )}
          <p className="qpf-auth-hint">
            {en
              ? 'Paste your Google AI Studio API Key (stored only in this browser).'
              : '貼上 Google AI Studio API Key（僅保存在此瀏覽器，不上傳資料庫）。'}
            {!uid && onSignIn && (
              <>
                {' '}
                <button
                  type="button"
                  className="qpf-inline-link"
                  disabled={busy}
                  onClick={onSignIn}
                >
                  {en ? 'Active member? Sign in' : '已是會員？前往登入'}
                </button>
              </>
            )}
          </p>
          <div className="period-ai-key-row">
            <input
              ref={inputRef}
              type="password"
              autoComplete="off"
              spellCheck={false}
              data-testid={resolvedTestIds.inlineKeyInput}
              value={inlineKeyInput}
              disabled={busy}
              onChange={event => setInlineKeyInput(event.target.value)}
              onKeyDown={handleKeyInputKeyDown}
              placeholder={en ? 'AIza... Google API Key' : '貼上 AIza... Google API Key'}
              aria-label="Google API Key"
            />
            <button
              type="button"
              data-testid={resolvedTestIds.inlineKeySave}
              className="qpf-key-save-btn"
              disabled={busy || !inlineKeyInput.trim()}
              onClick={handleSaveInlineKey}
            >
              {en ? 'Save key' : '儲存金鑰'}
            </button>
            {hasSavedKey && (
              <button
                type="button"
                className="button-secondary"
                disabled={busy}
                onClick={handleCancelKeyEditor}
              >
                {en ? 'Cancel' : '取消'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
