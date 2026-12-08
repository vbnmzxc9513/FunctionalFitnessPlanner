import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AI_MODELS,
  formatAiError,
  maskApiKey,
} from '../../src/domain/aiErrors.js';

const ALL_KNOWN_CODES = [
  'API_KEY_MISSING',
  'API_KEY_INVALID',
  'RATE_LIMITED',
  'AI_MEMBER_NOT_ACTIVE',
  'AI_MEMBER_DAILY_LIMIT',
  'AI_MEMBER_UNAVAILABLE',
  'AI_MEMBER_SIGN_IN_REQUIRED',
  'AI_MEMBER_FAILED',
  'AI_MEMBER_INVALID_INPUT',
  'AI_INVALID_JSON',
  'AI_INCOMPLETE_RESULT',
  'AI_EMPTY_RESPONSE',
  'AI_REQUEST_FAILED',
  'AI_TIMEOUT',
  'NETWORK_ERROR',
  'INVALID_PLANNING_RANGE',
];

test('DEFAULT_AI_MODELS exposes Gemini 2.5 Flash and Gemini 2.5 Pro', () => {
  assert.equal(Array.isArray(DEFAULT_AI_MODELS), true);
  assert.deepEqual(
    DEFAULT_AI_MODELS.map(item => item.id),
    ['gemini-2.5-flash', 'gemini-2.5-pro'],
  );
  assert.deepEqual(
    DEFAULT_AI_MODELS.map(item => item.label),
    ['Gemini 2.5 Flash', 'Gemini 2.5 Pro'],
  );
});

test('maskApiKey handles empty, short, whitespace-padded, and standard keys consistently', () => {
  assert.equal(maskApiKey(''), '');
  assert.equal(maskApiKey('   '), '');
  assert.equal(maskApiKey(null), '');
  assert.equal(maskApiKey(undefined), '');
  assert.equal(maskApiKey('1234'), '••••');
  assert.equal(maskApiKey('12345678'), '••••');
  assert.equal(maskApiKey('  12345678  '), '••••');
  assert.equal(maskApiKey('AIzaCoachSmokeKey12345'), 'AIza…2345');
  assert.equal(maskApiKey('  AIzaTestMockKey123456  '), 'AIza…3456');
});

test('formatAiError returns distinct, non-empty localized messages for every error code across zh/en and period/coach', () => {
  for (const surface of ['period', 'coach']) {
    for (const code of ALL_KNOWN_CODES) {
      const zh = formatAiError(code, 'zh', surface);
      const en = formatAiError(code, 'en', surface);
      assert.equal(typeof zh, 'string', `Expected zh string for ${surface}:${code}`);
      assert.equal(typeof en, 'string', `Expected en string for ${surface}:${code}`);
      assert.ok(zh.trim().length > 0, `Expected non-empty zh message for ${surface}:${code}`);
      assert.ok(en.trim().length > 0, `Expected non-empty en message for ${surface}:${code}`);
      assert.notEqual(zh, en, `Expected zh and en to differ for ${surface}:${code}`);
    }
  }
});

test('formatAiError defaults to zh and period surface', () => {
  assert.equal(formatAiError('API_KEY_MISSING'), formatAiError('API_KEY_MISSING', 'zh', 'period'));
  assert.equal(formatAiError('UNKNOWN_CODE'), formatAiError('UNKNOWN_CODE', 'zh', 'period'));
  assert.equal(formatAiError(undefined, 'en', 'unknown-surface'), formatAiError(undefined, 'en', 'period'));
});

test('formatAiError preserves exact period surface copy for key scenarios', () => {
  assert.match(formatAiError('API_KEY_MISSING', 'en', 'period'), /AI planning/);
  assert.match(formatAiError('API_KEY_MISSING', 'zh', 'period'), /AI 排課/);
  assert.match(formatAiError('API_KEY_INVALID', 'en', 'period'), /free rule planner/);
  assert.match(formatAiError('RATE_LIMITED', 'en', 'period'), /429/);
  assert.match(formatAiError('RATE_LIMITED', 'zh', 'period'), /429/);
  assert.match(formatAiError('AI_MEMBER_NOT_ACTIVE', 'en', 'period'), /free planner/);
  assert.match(formatAiError('AI_MEMBER_DAILY_LIMIT', 'en', 'period'), /quota is full/);
  assert.match(formatAiError('AI_MEMBER_UNAVAILABLE', 'zh', 'period'), /後端已部署/);
  assert.match(formatAiError('AI_MEMBER_SIGN_IN_REQUIRED', 'en', 'period'), /Member Cloud AI/);
  assert.match(formatAiError('AI_MEMBER_FAILED', 'en', 'period'), /Gemini 2\.5 Flash/);
  assert.match(formatAiError('AI_MEMBER_INVALID_INPUT', 'en', 'period'), /fewer weeks/);
  assert.match(formatAiError('INVALID_PLANNING_RANGE', 'en', 'period'), /Choose your dates again/);
  assert.match(formatAiError('INVALID_PLANNING_RANGE', 'zh', 'period'), /日期範圍已變更/);
  assert.match(formatAiError('NETWORK_ERROR', 'en', 'period'), /Network error/);
  assert.match(formatAiError('UNKNOWN_ERROR', 'en', 'period'), /safety and time limits/);
  assert.match(formatAiError('UNKNOWN_ERROR', 'zh', 'period'), /安全、暖身或時間上限/);
});

test('formatAiError maps all incomplete-result codes consistently on period surface', () => {
  const incompleteCodes = ['AI_INVALID_JSON', 'AI_INCOMPLETE_RESULT', 'AI_EMPTY_RESPONSE', 'AI_REQUEST_FAILED'];
  const expectedEn = formatAiError('AI_INVALID_JSON', 'en', 'period');
  const expectedZh = formatAiError('AI_INVALID_JSON', 'zh', 'period');
  assert.match(expectedEn, /incomplete response/);
  assert.match(expectedZh, /未完整回覆/);

  for (const code of incompleteCodes) {
    assert.equal(formatAiError(code, 'en', 'period'), expectedEn);
    assert.equal(formatAiError(code, 'zh', 'period'), expectedZh);
  }
});

test('formatAiError preserves coach-specific wording and distinct empty-response handling', () => {
  assert.match(formatAiError('API_KEY_MISSING', 'en', 'coach'), /chat with the AI Coach/);
  assert.match(formatAiError('API_KEY_MISSING', 'zh', 'coach'), /與 AI 教練對話/);
  assert.match(formatAiError('API_KEY_INVALID', 'en', 'coach'), /rejected/);
  assert.match(formatAiError('AI_MEMBER_NOT_ACTIVE', 'en', 'coach'), /paste your own Google API Key/);
  assert.match(formatAiError('AI_MEMBER_DAILY_LIMIT', 'en', 'coach'), /quota is full/);
  assert.match(formatAiError('AI_MEMBER_SIGN_IN_REQUIRED', 'en', 'coach'), /sign in with Google/);
  assert.match(formatAiError('AI_MEMBER_UNAVAILABLE', 'en', 'coach'), /temporarily unavailable/);
  assert.match(formatAiError('AI_MEMBER_FAILED', 'en', 'coach'), /Gemini 2\.5 Flash/);
  assert.match(formatAiError('AI_MEMBER_INVALID_INPUT', 'en', 'coach'), /clearing the conversation/);
  assert.match(formatAiError('AI_EMPTY_RESPONSE', 'en', 'coach'), /empty reply/);
  assert.match(formatAiError('AI_EMPTY_RESPONSE', 'zh', 'coach'), /沒有回傳內容/);
  assert.notEqual(
    formatAiError('AI_EMPTY_RESPONSE', 'en', 'coach'),
    formatAiError('AI_INVALID_JSON', 'en', 'coach'),
  );
  assert.match(formatAiError('UNKNOWN_ERROR', 'en', 'coach'), /AI Coach/);
  assert.match(formatAiError('UNKNOWN_ERROR', 'zh', 'coach'), /AI 教練回覆/);
});

test('formatAiError handles AI_TIMEOUT across zh/en and period/coach surfaces', () => {
  assert.equal(
    formatAiError('AI_TIMEOUT', 'zh', 'period'),
    'AI 回應逾時（可能模型忙碌或手機休眠中斷），請保持螢幕開啟再重試一次，或改用 Gemini 2.5 Flash／免費規則排課。',
  );
  assert.equal(
    formatAiError('AI_TIMEOUT', 'en', 'period'),
    'The AI request timed out (the model may be busy or the screen slept). Keep the screen awake and retry, or switch to Gemini 2.5 Flash / Free Rules.',
  );
  assert.equal(
    formatAiError('AI_TIMEOUT', 'zh', 'coach'),
    'AI 教練回應逾時，請保持網路連線再試一次。',
  );
  assert.equal(
    formatAiError('AI_TIMEOUT', 'en', 'coach'),
    'The AI Coach request timed out. Please check your connection and try again.',
  );
  assert.match(formatAiError('NETWORK_ERROR', 'zh', 'period'), /保持螢幕開啟/);
  assert.match(formatAiError('NETWORK_ERROR', 'en', 'period'), /screen awake/);
  assert.match(formatAiError('NETWORK_ERROR', 'zh', 'coach'), /保持螢幕開啟/);
  assert.match(formatAiError('NETWORK_ERROR', 'en', 'coach'), /screen awake/);
});

test('formatAiError guards against Object.prototype keys and non-string codes', () => {
  for (const badCode of ['toString', 'constructor', '__proto__', null, undefined, 500, {}]) {
    assert.equal(formatAiError(badCode, 'en', 'period'), formatAiError('FALLBACK_UNKNOWN', 'en', 'period'));
    assert.equal(formatAiError(badCode, 'zh', 'coach'), formatAiError('FALLBACK_UNKNOWN', 'zh', 'coach'));
  }
});
