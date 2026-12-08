import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkAvailableModels,
  generateAIPeriodChunk,
  generateAIPlan,
  generateCustomExerciseWithAI,
} from '../../src/services/gemini.js';
import {
  mapMemberCallableError,
  raceWithSignalAndTimeout,
} from '../../src/services/aiMembership.js';

function makeSseResponse(chunks) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }
      controller.close();
    },
  });
  return {
    ok: true,
    status: 200,
    headers: { get: name => (name.toLowerCase() === 'content-type' ? 'text/event-stream' : null) },
    body: stream,
  };
}

function makeJsonResponse(data, { ok = true, status = 200 } = {}) {
  return {
    ok,
    status,
    headers: { get: name => (name.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => data,
    text: async () => JSON.stringify(data),
  };
}

test('Gemini request carries context and dose schema and validates the response without a real API call', async () => {
  const original = globalThis.fetch;
  let payload;
  const response = { conclusion: 'Use light recovery', schedule: [1, 2, 3, 4, 5].map(day => ({ day, name: 'Day', theme: 'Rest', concept: 'Recover', coachAdvice: 'Keep it light', sessionType: 'rest', warmupNote: 'Rest today', cooldownNote: 'No extra cool-down needed', routine: [], prescriptions: [] })) };
  globalThis.fetch = async (_url, request) => {
    payload = JSON.parse(request.body);
    return { json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(response) }] } }] }) };
  };
  try {
    const result = await generateAIPlan({}, 1, 1, 'test-only', {}, [], 'Coordination', 35, '', {}, 'en', undefined,
      { currentDate: '2026-10-13', currentWeek: '2026-W42', context: { badmintonDays: [2, 5, 6], competitionDate: '2026-11-16' } });
    assert.equal(result.schedule[0].routine.length, 0);
    assert.ok(payload.contents[0].parts[0].text.includes('Write all human-facing text in ENGLISH'));
    assert.ok(payload.contents[0].parts[0].text.includes('34'));
    assert.ok(payload.generationConfig.responseSchema.properties.schedule.items.required.includes('prescriptions'));
  } finally { globalThis.fetch = original; }
});

test('generateAIPeriodChunk enforces hard timeout on hanging fetch and stalled body/stream with AI_TIMEOUT', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;

  try {
    // 1. Hanging fetch that never resolves (even if mock ignores AbortSignal)
    globalThis.fetch = async () => {
      fetchCalls += 1;
      return new Promise(() => {});
    };

    await assert.rejects(
      () => generateAIPeriodChunk({
        prompt: 'Plan week 1',
        apiKey: 'AIzaTestKey',
        model: 'gemini-2.5-flash',
        timeoutMs: 35,
        retryDelayMs: 5,
      }),
      { message: 'AI_TIMEOUT' },
    );
    // Initial attempt + 1 transient retry
    assert.equal(fetchCalls, 2);

    // 2. Stalled SSE stream mid-response triggers per-chunk idle AI_TIMEOUT
    let streamCalls = 0;
    const encoder = new TextEncoder();
    globalThis.fetch = async () => {
      streamCalls += 1;
      const stalledStream = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode('data: {"candidates":[{"content":{"parts":[{"text":"{\\"days\\":["}]}}]}\n\n'));
          // Intentionally never closes or emits another chunk
        },
      });
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'text/event-stream' },
        body: stalledStream,
      };
    };

    await assert.rejects(
      () => generateAIPeriodChunk({
        prompt: 'Plan week 1',
        apiKey: 'AIzaTestKey',
        model: 'gemini-2.5-flash',
        timeoutMs: 300,
        streamIdleMs: 30,
        retryDelayMs: 5,
      }),
      { message: 'AI_TIMEOUT' },
    );
    assert.equal(streamCalls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('generateAIPeriodChunk rejects immediately with ABORTED on user cancel without retrying', async () => {
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  let calls = 0;

  try {
    globalThis.fetch = async (_url, init) => {
      calls += 1;
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        }, { once: true });
      });
    };

    setTimeout(() => controller.abort(), 20);

    await assert.rejects(
      () => generateAIPeriodChunk({
        prompt: 'Plan week 1',
        apiKey: 'AIzaTestKey',
        model: 'gemini-2.5-pro',
        signal: controller.signal,
        timeoutMs: 5000,
        retryDelayMs: 5,
      }),
      { message: 'ABORTED' },
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('generateAIPeriodChunk retries once on transient NETWORK_ERROR and falls back to gemini-2.5-flash for non-flash models', async () => {
  const originalFetch = globalThis.fetch;
  const expected = { days: [{ date: '2026-12-08', name: 'Upper Push' }] };

  try {
    // 1. Flash model transient NETWORK_ERROR retries once on flash and succeeds
    const flashUrls = [];
    globalThis.fetch = async url => {
      flashUrls.push(url);
      if (flashUrls.length === 1) throw new TypeError('Failed to fetch');
      return makeSseResponse([
        `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(expected) }] } }] })}\n\n`,
      ]);
    };

    const flashResult = await generateAIPeriodChunk({
      prompt: 'Plan week 1',
      apiKey: 'AIzaTestKey',
      model: 'gemini-2.5-flash',
      retryDelayMs: 5,
    });
    assert.deepEqual(flashResult, expected);
    assert.equal(flashUrls.length, 2);
    assert.match(flashUrls[0], /gemini-2\.5-flash:streamGenerateContent\?alt=sse/);
    assert.match(flashUrls[1], /gemini-2\.5-flash:streamGenerateContent\?alt=sse/);

    // 2. Non-flash model transient NETWORK_ERROR falls back to gemini-2.5-flash on retry
    const proUrls = [];
    globalThis.fetch = async url => {
      proUrls.push(url);
      if (proUrls.length === 1) throw new TypeError('Failed to fetch');
      return makeSseResponse([
        `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(expected) }] } }] })}\n\n`,
      ]);
    };

    const proResult = await generateAIPeriodChunk({
      prompt: 'Plan week 1',
      apiKey: 'AIzaTestKey',
      model: 'gemini-3.0-flash',
      retryDelayMs: 5,
    });
    assert.deepEqual(proResult, expected);
    assert.equal(proUrls.length, 2);
    assert.match(proUrls[0], /gemini-3\.0-flash:streamGenerateContent\?alt=sse/);
    assert.match(proUrls[1], /gemini-2\.5-flash:streamGenerateContent\?alt=sse/);

    // 3. Auth / rate-limit errors NEVER retry
    let authCalls = 0;
    globalThis.fetch = async () => {
      authCalls += 1;
      return makeJsonResponse({ error: { code: 401, message: 'API key not valid' } }, { ok: false, status: 401 });
    };
    await assert.rejects(
      () => generateAIPeriodChunk({
        prompt: 'Plan week 1',
        apiKey: 'bad-key',
        model: 'gemini-2.5-pro',
        retryDelayMs: 5,
      }),
      { message: 'API_KEY_INVALID' },
    );
    assert.equal(authCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('generateAIPeriodChunk assembles multi-chunk SSE JSON, supports JSON proxy responses, and falls back to :generateContent on SSE error', async () => {
  const originalFetch = globalThis.fetch;
  const fullPayload = { days: [{ date: '2026-12-08', name: 'Mobility + Power' }] };
  const jsonText = JSON.stringify(fullPayload);
  const partA = jsonText.slice(0, 18);
  const partB = jsonText.slice(18);

  try {
    // 1. Multi-chunk SSE with thought part skipped and line split across TCP chunks
    const sseUrls = [];
    const chunk1 = `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ thought: true, text: 'thinking...' }, { text: partA }] } }] })}\n\n`;
    const chunk2Full = `data: ${JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: partB }] } }] })}\n\n`;
    globalThis.fetch = async url => {
      sseUrls.push(url);
      return makeSseResponse([
        chunk1,
        chunk2Full.slice(0, 20),
        chunk2Full.slice(20),
      ]);
    };

    const sseResult = await generateAIPeriodChunk({
      prompt: 'Plan week 1',
      apiKey: 'AIzaTestKey',
      model: 'gemini-2.5-flash',
    });
    assert.deepEqual(sseResult, fullPayload);
    assert.equal(sseUrls.length, 1);
    assert.match(sseUrls[0], /:streamGenerateContent\?alt=sse/);

    // 2. Plain application/json response on SSE endpoint is parsed directly without extra request
    const jsonCompatUrls = [];
    globalThis.fetch = async url => {
      jsonCompatUrls.push(url);
      return makeJsonResponse({ candidates: [{ content: { parts: [{ text: jsonText }] } }] });
    };
    const jsonCompatResult = await generateAIPeriodChunk({
      prompt: 'Plan week 1',
      apiKey: 'AIzaTestKey',
      model: 'gemini-2.5-flash',
    });
    assert.deepEqual(jsonCompatResult, fullPayload);
    assert.equal(jsonCompatUrls.length, 1);

    // 3. SSE HTTP 500 or incomplete stream falls back once to :generateContent cleanly
    const fallbackUrls = [];
    globalThis.fetch = async url => {
      fallbackUrls.push(url);
      if (url.includes(':streamGenerateContent')) {
        return makeJsonResponse({ error: { code: 500, message: 'Stream unavailable' } }, { ok: false, status: 500 });
      }
      return makeJsonResponse({ candidates: [{ content: { parts: [{ text: jsonText }] } }] });
    };

    const fallbackResult = await generateAIPeriodChunk({
      prompt: 'Plan week 1',
      apiKey: 'AIzaTestKey',
      model: 'gemini-2.5-flash',
    });
    assert.deepEqual(fallbackResult, fullPayload);
    assert.equal(fallbackUrls.length, 2);
    assert.match(fallbackUrls[0], /:streamGenerateContent\?alt=sse/);
    assert.match(fallbackUrls[1], /:generateContent\?/);

    // 4. Truncated/invalid JSON in SSE stream falls back once to :generateContent
    const truncatedUrls = [];
    globalThis.fetch = async url => {
      truncatedUrls.push(url);
      if (url.includes(':streamGenerateContent')) {
        return makeSseResponse([
          'data: {"candidates":[{"content":{"parts":[{"text":"{\\"days\\":[{\\"date\\""}]}}]}\n\n',
        ]);
      }
      return makeJsonResponse({ candidates: [{ content: { parts: [{ text: jsonText }] } }] });
    };

    const recoveredResult = await generateAIPeriodChunk({
      prompt: 'Plan week 1',
      apiKey: 'AIzaTestKey',
      model: 'gemini-2.5-flash',
    });
    assert.deepEqual(recoveredResult, fullPayload);
    assert.equal(truncatedUrls.length, 2);
    assert.match(truncatedUrls[0], /:streamGenerateContent\?alt=sse/);
    assert.match(truncatedUrls[1], /:generateContent\?/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('supportsThinkingConfig sends thinkingBudget ONLY for gemini-2.5-* and omits it for gemini-3.0-flash', async () => {
  const originalFetch = globalThis.fetch;
  const capturedByModel = new Map();

  try {
    globalThis.fetch = async (url, request) => {
      const modelMatch = url.match(/models\/([^:]+):/);
      capturedByModel.set(modelMatch?.[1], JSON.parse(request.body));
      return makeJsonResponse({
        candidates: [{ content: { parts: [{ text: JSON.stringify({ days: [] }) }] } }],
      });
    };

    await generateAIPeriodChunk({ prompt: 'Plan', apiKey: 'AIzaTestKey', model: 'gemini-3.0-flash' });
    await generateAIPeriodChunk({ prompt: 'Plan', apiKey: 'AIzaTestKey', model: 'gemini-2.5-flash' });
    await generateAIPeriodChunk({ prompt: 'Plan', apiKey: 'AIzaTestKey', model: 'gemini-2.5-pro' });

    const g3 = capturedByModel.get('gemini-3.0-flash');
    assert.equal(Object.hasOwn(g3.generationConfig, 'thinkingConfig'), false);

    const g25Flash = capturedByModel.get('gemini-2.5-flash');
    assert.deepEqual(g25Flash.generationConfig.thinkingConfig, { thinkingBudget: 0 });

    const g25Pro = capturedByModel.get('gemini-2.5-pro');
    assert.deepEqual(g25Pro.generationConfig.thinkingConfig, { thinkingBudget: 1024 });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('checkAvailableModels and generateCustomExerciseWithAI respect timeouts cleanly', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Promise(() => {});

    const models = await checkAvailableModels('AIzaTestKey', { timeoutMs: 25 });
    assert.deepEqual(models, [{ id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' }]);

    await assert.rejects(
      () => generateCustomExerciseWithAI({
        name: '啞鈴划船',
        apiKey: 'AIzaTestKey',
        model: 'gemini-2.5-flash',
        timeoutMs: 25,
      }),
      { message: 'AI_TIMEOUT' },
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('aiMembership raceWithSignalAndTimeout and mapMemberCallableError handle AI_TIMEOUT and ABORTED', async () => {
  const ok = await raceWithSignalAndTimeout(Promise.resolve('done'), { timeoutMs: 100 });
  assert.equal(ok, 'done');

  await assert.rejects(
    () => raceWithSignalAndTimeout(new Promise(() => {}), { timeoutMs: 25 }),
    { message: 'AI_TIMEOUT' },
  );

  const controller = new AbortController();
  setTimeout(() => controller.abort(), 15);
  await assert.rejects(
    () => raceWithSignalAndTimeout(new Promise(() => {}), { signal: controller.signal, timeoutMs: 5000 }),
    { message: 'ABORTED' },
  );

  assert.equal(mapMemberCallableError(new Error('AI_TIMEOUT')).message, 'AI_TIMEOUT');
  assert.equal(mapMemberCallableError({ code: 'functions/deadline-exceeded' }).message, 'AI_TIMEOUT');
  assert.equal(mapMemberCallableError(new Error('ABORTED')).message, 'ABORTED');
  assert.equal(mapMemberCallableError(new Error('AI_MEMBER_DAILY_LIMIT')).message, 'AI_MEMBER_DAILY_LIMIT');
});
