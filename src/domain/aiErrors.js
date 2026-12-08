export const DEFAULT_AI_MODELS = Object.freeze([
  Object.freeze({ id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' }),
  Object.freeze({ id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' }),
]);

/**
 * Mask a user-provided API key for safe display in badges and status strips.
 * Returns empty string for blank inputs, '••••' for short keys (<= 8 chars),
 * and 'xxxx…yyyy' for standard keys.
 */
export function maskApiKey(key) {
  const clean = String(key ?? '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••';
  return `${clean.slice(0, 4)}…${clean.slice(-4)}`;
}

const PERIOD_ERRORS = {
  API_KEY_MISSING: {
    en: 'Enter your Google API Key above (or sign in with an active member account) to use AI planning.',
    zh: '請先在上方貼上你的 Google API Key（或使用具會員權限的 Google 帳號登入），再啟動 AI 排課。',
  },
  API_KEY_INVALID: {
    en: 'Your Google API Key was rejected. Check the key or switch to the free rule planner.',
    zh: 'Google API Key 驗證失敗，請確認金鑰是否正確，或改用免費規則排課。',
  },
  RATE_LIMITED: {
    en: 'Google API rate limit reached (429). Wait a moment and retry, or use the free rule planner.',
    zh: '已達 Google API 頻率上限（429），請稍候重試或改用免費規則排課。',
  },
  AI_MEMBER_NOT_ACTIVE: {
    en: 'Cloud member AI is not active for this account. You can still use your own Google API Key or the free planner.',
    zh: '此帳號目前未開通雲端會員 AI 權限，你仍可改用自己的 Google API Key 或免費規則排課。',
  },
  AI_MEMBER_DAILY_LIMIT: {
    en: 'Today’s member cloud AI quota is full. Retry tomorrow, use your own API key, or use the free planner.',
    zh: '今日會員雲端 AI 額度已達上限，可明天再試、改用個人 API Key 或免費規則排課。',
  },
  AI_MEMBER_UNAVAILABLE: {
    en: 'Member cloud AI service is not available right now. Use your own API key or the free planner.',
    zh: '會員雲端 AI 服務目前無法連線（請確認後端已部署），可改用個人 API Key 或免費規則排課。',
  },
  AI_MEMBER_SIGN_IN_REQUIRED: {
    en: 'Please sign in with Google to use Member Cloud AI, or switch to your own API key / free planner.',
    zh: '請先使用 Google 帳號登入以啟用會員雲端 AI，或改用個人 API Key／免費規則排課。',
  },
  AI_MEMBER_FAILED: {
    en: 'The cloud AI model did not complete this request (it may be temporarily busy). Please retry or switch to Gemini 2.5 Flash / the free planner.',
    zh: '雲端 AI 模型暫時未能完成回覆（可能過載或逾時），請重試一次、切換至 Gemini 2.5 Flash，或改用免費規則排課。',
  },
  AI_MEMBER_INVALID_INPUT: {
    en: 'The request exceeded the cloud AI input limit. Try shortening your notes or planning fewer weeks at once.',
    zh: '送出的條件內容超出雲端 AI 上限，請精簡補充說明或縮短單次規劃天數後再試。',
  },
  AI_INCOMPLETE: {
    en: 'The AI model returned an incomplete response. Please retry or switch to Gemini 2.5 Flash.',
    zh: 'AI 模型這次未完整回覆，請重試一次，或改選 Gemini 2.5 Flash。',
  },
  AI_TIMEOUT: {
    en: 'The AI request timed out (the model may be busy or the screen slept). Keep the screen awake and retry, or switch to Gemini 2.5 Flash / Free Rules.',
    zh: 'AI 回應逾時（可能模型忙碌或手機休眠中斷），請保持螢幕開啟再重試一次，或改用 Gemini 2.5 Flash／免費規則排課。',
  },
  NETWORK_ERROR: {
    en: 'Network error while contacting Gemini. Check your connection, keep your screen awake on mobile, and retry.',
    zh: '連線至 Gemini 時發生網路錯誤，請檢查網路並在手機上保持螢幕開啟後重試。',
  },
  INVALID_PLANNING_RANGE: {
    en: 'Choose your dates again.',
    zh: '日期範圍已變更，請重新選擇。',
  },
  FALLBACK: {
    en: 'AI could not produce a valid plan within your safety and time limits. Retry or switch to the free rule planner.',
    zh: 'AI 產出的課表未通過安全、暖身或時間上限檢查，請重試一次，或先改用免費規則排課。',
  },
};

const COACH_ERRORS = {
  API_KEY_MISSING: {
    en: 'Paste your Google API Key above (or sign in with an active member account) to chat with the AI Coach.',
    zh: '請先在上方貼上你的 Google API Key（或使用具會員權限的 Google 帳號登入），再開始與 AI 教練對話。',
  },
  API_KEY_INVALID: {
    en: 'Your Google API Key was rejected. Please check the key and try again.',
    zh: 'Google API Key 驗證失敗，請確認金鑰是否正確後再試一次。',
  },
  RATE_LIMITED: {
    en: 'Google API rate limit reached (429). Please wait a moment and try again.',
    zh: '已達 Google API 頻率上限（429），請稍候片刻再重試。',
  },
  AI_MEMBER_NOT_ACTIVE: {
    en: 'Cloud member AI is not active for this account. You can still paste your own Google API Key above.',
    zh: '此帳號目前未開通會員雲端 AI 權限，你仍可在上方貼上自己的 Google API Key 使用。',
  },
  AI_MEMBER_DAILY_LIMIT: {
    en: 'Today’s member cloud AI quota is full. Try again tomorrow or switch to your own Google API Key.',
    zh: '今日會員雲端 AI 額度已達上限，請明天再試或改用個人 Google API Key。',
  },
  AI_MEMBER_UNAVAILABLE: {
    en: 'Member cloud AI service is temporarily unavailable. You can switch to your own API key.',
    zh: '會員雲端 AI 服務目前無法連線，可先改用個人 Google API Key。',
  },
  AI_MEMBER_SIGN_IN_REQUIRED: {
    en: 'Please sign in with Google to use Member Cloud AI.',
    zh: '請使用 Google 帳號登入以使用會員專屬雲端 AI。',
  },
  AI_MEMBER_FAILED: {
    en: 'The cloud AI model did not complete this reply (it may be temporarily busy). Please retry or switch to Gemini 2.5 Flash.',
    zh: '雲端 AI 模型暫時未能完成回覆（可能過載或逾時），請重試一次或切換至 Gemini 2.5 Flash。',
  },
  AI_MEMBER_INVALID_INPUT: {
    en: 'Your message exceeded the cloud AI input limit. Try shortening your message or clearing the conversation.',
    zh: '送出的對話內容超出雲端 AI 上限，請精簡訊息或清除對話後再試。',
  },
  AI_INCOMPLETE: {
    en: 'The AI Coach could not complete that reply. Please try again or switch to Gemini 2.5 Flash.',
    zh: 'AI 教練這次未能完整回覆，請再試一次，或改選 Gemini 2.5 Flash。',
  },
  AI_EMPTY_RESPONSE: {
    en: 'The coach returned an empty reply. Please try asking again.',
    zh: 'AI 教練這次沒有回傳內容，請再試一次。',
  },
  AI_TIMEOUT: {
    en: 'The AI Coach request timed out. Please check your connection and try again.',
    zh: 'AI 教練回應逾時，請保持網路連線再試一次。',
  },
  NETWORK_ERROR: {
    en: 'Network error while reaching Gemini. Please check your connection, keep your screen awake on mobile, and retry.',
    zh: '連線至 Gemini 時發生網路錯誤，請檢查網路並在手機上保持螢幕開啟後重試。',
  },
  INVALID_PLANNING_RANGE: {
    en: 'Choose your dates again.',
    zh: '日期範圍已變更，請重新選擇。',
  },
  FALLBACK: {
    en: 'Could not get a reply from the AI Coach. Please try again.',
    zh: '目前無法取得 AI 教練回覆，請稍後再試。',
  },
};

const INCOMPLETE_RESULT_CODES = new Set([
  'AI_INVALID_JSON',
  'AI_INCOMPLETE_RESULT',
  'AI_REQUEST_FAILED',
]);

/**
 * Format an AI error code into a localized user-facing message for either
 * the period auto-planner (`'period'`) or the AI Coach drawer (`'coach'`).
 */
export function formatAiError(code, lang = 'zh', surface = 'period') {
  const locale = lang === 'en' ? 'en' : 'zh';
  const isCoach = surface === 'coach';
  const table = isCoach ? COACH_ERRORS : PERIOD_ERRORS;

  if (code === 'AI_EMPTY_RESPONSE') {
    return isCoach ? table.AI_EMPTY_RESPONSE[locale] : table.AI_INCOMPLETE[locale];
  }

  if (INCOMPLETE_RESULT_CODES.has(code)) {
    return table.AI_INCOMPLETE[locale];
  }

  const entry = typeof code === 'string' && Object.hasOwn(table, code)
    ? table[code]
    : table.FALLBACK;

  return entry[locale];
}
