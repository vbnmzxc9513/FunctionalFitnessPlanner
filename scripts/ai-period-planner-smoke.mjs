import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer';

const port = Number(process.env.AI_PERIOD_SMOKE_PORT || 5216);
const site = `http://127.0.0.1:${port}/FunctionalFitnessPlanner/`;
const server = spawn(process.execPath, ['scripts/smoke-server.mjs', String(port)], {
  env: { ...process.env, SMOKE_DISABLE_HMR: '1' },
  stdio: 'ignore',
});

function buildMockChunkFromPrompt(prompt) {
  const match = prompt.match(/editableDates 輸出 days 陣列（每天恰一筆，日期必須完全一致，不可包含受保護日期）：\n(\[.*\])/);
  if (!match) throw new Error('Could not parse editableDates from AI period prompt');
  const editableDates = JSON.parse(match[1]);
  const includeReport = prompt.includes('個人化教練總結報告');

  const days = editableDates.map((policy, index) => {
    if (policy.warmupMode === 'none' || policy.suggestedSessionType === 'rest') {
      return {
        date: policy.date,
        name: `休息日 ${policy.day}`,
        theme: '主動休息',
        concept: '保留身體恢復空間',
        coachAdvice: '睡眠與補水優先。',
        sessionType: 'rest',
        warmupNote: '休息日不需暖身。',
        cooldownNote: '休息日以睡眠恢復為主。',
        routine: [],
        prescriptions: [],
      };
    }
    if (policy.isCourtDay || index % 2 === 1) {
      return {
        date: policy.date,
        name: `動態恢復 ${policy.day}`,
        theme: '關節活動與恢復',
        concept: '保持羽球關節活動範圍並舒緩疲勞。',
        coachAdvice: '以輕鬆流暢的節奏完成八段暖身。',
        sessionType: 'recovery',
        warmupNote: '標準八段動態暖身作為恢復核心。',
        cooldownNote: '不需額外收操。',
        routine: [],
        prescriptions: [],
      };
    }
    return {
      date: policy.date,
      name: `羽球肌力 ${policy.day}`,
      theme: '羽球下肢分腿與核心穩定',
      concept: '建立弓步急停與軀幹抗旋轉力量傳遞。',
      coachAdvice: '主項保留 2 次餘力，隔天觀察感受。',
      sessionType: 'training',
      warmupNote: '先完成八段動態暖身，再做下肢準備組。',
      cooldownNote: '完成後配合慢呼吸收尾。',
      routine: ['bf_B01', 'dead_bug'],
      prescriptions: [
        {
          id: 'bf_B01',
          sets: 2,
          value: '8',
          unit: 'reps',
          restSeconds: 60,
          perSide: true,
          phase: 'strength',
          preparation: {
            sets: 1,
            value: '5',
            unit: 'reps',
            restSeconds: 30,
            perSide: true,
            instruction: '徒手小幅度分腿下蹲啟動平衡。',
          },
        },
        {
          id: 'dead_bug',
          sets: 2,
          value: '8',
          unit: 'reps',
          restSeconds: 45,
          perSide: true,
          phase: 'accessory',
        },
      ],
    };
  });

  return {
    days,
    ...(includeReport ? {
      report: {
        reviewAndPraise: '這段時間你開始建立規律的羽球體能基準，這份主動規劃的行動力非常值得肯定！',
        reminders: [
          '每次訓練都已鎖定八段動態暖身，請優先維持流暢度與呼吸節奏。',
          '主訓練保留約 2 次餘力，若有明顯疲勞可隨時切換恢復安排。',
        ],
        planOverview: '本週兼顧下肢分腿煞車、核心抗旋轉與八大關節活動度，建立穩健的羽球移動與發力基礎。',
        checkpoints: '期中檢核動作品質與翌日腿部清爽度，穩定達標後再於下一段微調負荷。',
      },
    } : {}),
  };
}

let browser;
try {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try { if ((await fetch(site)).ok) break; } catch { /* starting */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  const resolveExecutablePath = () => {
    if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env.PUPPETEER_EXECUTABLE_PATH;
    try {
      const bundled = puppeteer.executablePath();
      if (bundled && existsSync(bundled)) return bundled;
    } catch { /* fallback to system browser */ }
    return ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
  };
  const executablePath = resolveExecutablePath();
  const launchOptions = {
    headless: true,
    args: ['--no-sandbox'],
    ...(executablePath ? { executablePath } : {}),
  };
  browser = await puppeteer.launch(launchOptions);

  for (const width of [320, 390, 1440]) {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 844 });
    const errors = [];
    const externalRequests = [];
    let aiRequests = 0;
    page.on('pageerror', err => errors.push(err.message));

    await page.setRequestInterception(true);
    page.on('request', req => {
      const url = req.url();
      if (url.startsWith(`http://127.0.0.1:${port}/`) || url.startsWith('data:') || url.startsWith('blob:')) {
        req.continue();
        return;
      }
      if (url.startsWith('https://generativelanguage.googleapis.com/')) {
        if (req.method() === 'OPTIONS') {
          req.respond({
            status: 204,
            headers: {
              'access-control-allow-origin': '*',
              'access-control-allow-methods': 'GET, POST, OPTIONS',
              'access-control-allow-headers': 'content-type, x-goog-api-key',
            },
          });
          return;
        }
        const isGenerate = url.includes(':generateContent');
        const isStream = url.includes(':streamGenerateContent');
        if (!isGenerate && !isStream) {
          req.respond({
            status: 200,
            contentType: 'application/json',
            headers: { 'access-control-allow-origin': '*' },
            body: JSON.stringify({
              models: [
                { name: 'models/gemini-2.5-flash', supportedGenerationMethods: ['generateContent'] },
                { name: 'models/gemini-2.5-pro', supportedGenerationMethods: ['generateContent'] },
              ],
            }),
          });
          return;
        }
        aiRequests += 1;
        const body = JSON.parse(req.postData() || '{}');
        const prompt = body?.contents?.[0]?.parts?.[0]?.text || '';
        const mockJson = JSON.stringify(buildMockChunkFromPrompt(prompt));
        if (isStream) {
          const mid = Math.ceil(mockJson.length / 2);
          const sse = [
            `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: mockJson.slice(0, mid) }] } }] })}\n\n`,
            `data: ${JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: mockJson.slice(mid) }] } }] })}\n\n`,
          ].join('');
          req.respond({
            status: 200,
            contentType: 'text/event-stream; charset=utf-8',
            headers: { 'access-control-allow-origin': '*' },
            body: sse,
          });
          return;
        }
        req.respond({
          status: 200,
          contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
          body: JSON.stringify({
            candidates: [{ finishReason: 'STOP', content: { parts: [{ text: mockJson }] } }],
          }),
        });
        return;
      }
      externalRequests.push(url);
      req.abort();
    });

    const assertNoOverflow = async label => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      assert.equal(overflow, false, `Horizontal overflow on ${label} at ${width}px`);
    };

    const clickNavPlan = async () => {
      await page.evaluate(() => {
        const buttons = [...document.querySelectorAll('nav button')];
        const planBtn = buttons.find(btn => /課表|Plan/.test(btn.textContent));
        if (planBtn) planBtn.click();
      });
    };

    await page.goto(site, { waitUntil: 'networkidle2' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle2' });

    // Navigate to Plan -> Auto Plan -> Plan B single-page QuickPlanForm
    await clickNavPlan();
    await page.waitForSelector('[data-testid="open-auto-planner"]', { visible: true });
    await page.click('[data-testid="open-auto-planner"]');
    await page.waitForSelector('[data-testid="period-workspace"]', { visible: true });
    await page.waitForSelector('[data-testid="quick-plan-form"]', { visible: true });

    // (a) Collapsible fixed schedule starts collapsed with summary chips
    const initialScheduleState = await page.evaluate(() => {
      const details = document.querySelector('[data-testid="quick-plan-fixed-schedule"]');
      const chips = [...(details?.querySelectorAll('.qpf-summary-chip') || [])]
        .map(el => el.textContent.trim())
        .filter(Boolean);
      return { exists: Boolean(details), open: Boolean(details?.open), chipCount: chips.length };
    });
    assert.equal(initialScheduleState.exists, true, `Expected quick-plan-fixed-schedule at ${width}px`);
    assert.equal(initialScheduleState.open, false, `Expected quick-plan-fixed-schedule collapsed initially at ${width}px`);
    assert.ok(initialScheduleState.chipCount >= 1, `Expected summary chips inside collapsed fixed schedule at ${width}px`);

    // (b) In Free Rules (default when no AI auth), quick-plan-note is hidden
    await page.waitForSelector('[data-testid="mode-template"]', { visible: true });
    await page.click('[data-testid="mode-template"]');
    const noteHiddenInFree = await page.evaluate(() => !document.querySelector('[data-testid="quick-plan-note"]'));
    assert.equal(noteHiddenInFree, true, `Expected quick-plan-note hidden in Free Rules mode at ${width}px`);
    await assertNoOverflow('QuickPlanForm (Free Rules collapsed)');

    // (c) Selecting body-mood-care reveals unified care-region-* chips and generates a valid non-empty recovery plan in Free Rules
    await page.waitForSelector('[data-testid="body-mood-care"]', { visible: true });
    await page.click('[data-testid="body-mood-care"]');
    for (const region of ['shoulder', 'thoracic', 'hip', 'posterior', 'ankle']) {
      await page.waitForSelector(`[data-testid="care-region-${region}"]`, { visible: true });
    }
    await page.click('[data-testid="care-region-shoulder"]');
    const careSelected = await page.$eval('[data-testid="care-region-shoulder"]', el => el.getAttribute('aria-pressed'));
    assert.equal(careSelected, 'true', `Expected care-region-shoulder pressed at ${width}px`);
    await assertNoOverflow('QuickPlanForm (body-mood-care)');

    await page.click('[data-testid="plan-preview-create"]');
    await page.waitForSelector('[data-testid="period-plan-preview"]', { visible: true });
    await page.waitForSelector('.period-agenda-week', { visible: true });

    const careRecoveryCheck = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-testid^="period-day-"]')];
      const alerts = [...document.querySelectorAll('[data-testid="period-plan-preview"] [role="alert"]')].map(el => el.textContent.trim());
      const nonEmptyDays = rows.filter(row => {
        const minsText = row.querySelector('.period-agenda-minutes')?.textContent || '';
        const mins = Number.parseInt(minsText, 10);
        const countsText = row.querySelector('.period-agenda-counts')?.textContent || '';
        const nums = [...countsText.matchAll(/\d+/g)].map(m => Number(m[0]));
        return (Number.isFinite(mins) && mins > 0) || nums.some(n => n > 0);
      });
      const recoveryDays = rows.filter(row => /恢復|Recovery/i.test(row.textContent || ''));
      return {
        rowCount: rows.length,
        alerts,
        nonEmptyCount: nonEmptyDays.length,
        recoveryCount: recoveryDays.length,
      };
    });
    assert.deepEqual(careRecoveryCheck.alerts, [], `Unexpected alerts on Free Rules care preview at ${width}px`);
    assert.ok(careRecoveryCheck.rowCount >= 7, `Expected >= 7 days in Free Rules care preview at ${width}px`);
    assert.ok(careRecoveryCheck.nonEmptyCount >= 1, `Expected non-empty recovery sessions (not all-rest) for body-mood-care at ${width}px`);
    assert.ok(careRecoveryCheck.recoveryCount >= 1, `Expected recovery-labeled days for body-mood-care at ${width}px`);

    // Verify preview analytics disclosure works on Free Rules preview
    await page.waitForSelector('[data-testid="preview-analytics-disclosure"]', { visible: true });
    const freeAnalyticsInitiallyOpen = await page.$eval('[data-testid="preview-analytics-disclosure"]', el => el.open);
    assert.equal(freeAnalyticsInitiallyOpen, false, `Expected preview-analytics-disclosure collapsed initially on Free Rules preview at ${width}px`);
    await page.click('[data-testid="preview-analytics-disclosure"] > summary');
    await page.waitForSelector('[data-testid="period-analytics-charts"]', { visible: true });
    await assertNoOverflow('Free Rules care preview');

    // Return to QuickPlanForm from draft preview
    await page.click('.period-preview-actions .button-secondary');
    await page.waitForSelector('[data-testid="quick-plan-form"]', { visible: true });
    await page.click('[data-testid="body-mood-normal"]');

    // (b) Switching to AI mode reveals quick-plan-note and AiAuthBar (period-inline-key-box -> save -> period-byok-ready)
    await page.click('[data-testid="mode-ai"]');
    await page.waitForSelector('[data-testid="quick-plan-note"]', { visible: true });
    await page.waitForSelector('[data-testid="quick-plan-message"]', { visible: true });
    await page.waitForSelector('[data-testid="period-inline-key-box"]', { visible: true });
    await page.waitForSelector('[data-testid="period-inline-key-input"]', { visible: true });
    await page.type('[data-testid="period-inline-key-input"]', 'AIzaTestMockKey123456');
    await page.click('[data-testid="period-inline-key-save"]');
    await page.waitForSelector('[data-testid="period-byok-ready"]', { visible: true });

    // (a) Expand quick-plan-fixed-schedule in AI mode and verify schedule + Library + Settings links
    await page.click('[data-testid="quick-plan-fixed-schedule"] > summary');
    const expandedOpen = await page.$eval('[data-testid="quick-plan-fixed-schedule"]', el => el.open);
    assert.equal(expandedOpen, true, `Expected quick-plan-fixed-schedule to expand at ${width}px`);
    await page.waitForSelector('[data-testid="quick-plan-schedule"]', { visible: true });
    await page.waitForSelector('[data-testid="quick-plan-open-library"]', { visible: true });
    await page.waitForSelector('[data-testid="quick-plan-open-settings"]', { visible: true });
    await assertNoOverflow('QuickPlanForm (AI mode + fixed schedule expanded)');

    // (d) Generate AI plan directly from single-page form
    await page.waitForSelector('[data-testid="plan-preview-create"]', { visible: true });
    await page.click('[data-testid="plan-preview-create"]');

    // Draft Preview: agenda week BEFORE preview-analytics-disclosure, ai-refine-box & period-coach-report visible
    await page.waitForSelector('[data-testid="period-plan-preview"]', { visible: true });
    await page.waitForSelector('.period-agenda-week', { visible: true });
    await page.waitForSelector('[data-testid="ai-refine-box"]', { visible: true });
    await page.waitForSelector('[data-testid="period-coach-report"]', { visible: true });
    await page.waitForSelector('[data-testid="preview-analytics-disclosure"]', { visible: true });
    assert.ok(aiRequests >= 1, `Expected mocked Gemini request at ${width}px`);

    const previewOrder = await page.evaluate(() => {
      const agenda = document.querySelector('.period-agenda-week');
      const disclosure = document.querySelector('[data-testid="preview-analytics-disclosure"]');
      if (!agenda || !disclosure) return null;
      const docOrderBefore = Boolean(agenda.compareDocumentPosition(disclosure) & Node.DOCUMENT_POSITION_FOLLOWING);
      const visualOrderBefore = agenda.getBoundingClientRect().top < disclosure.getBoundingClientRect().top;
      return { docOrderBefore, visualOrderBefore, disclosureOpen: Boolean(disclosure.open) };
    });
    assert.ok(previewOrder, `Expected agenda and preview-analytics-disclosure at ${width}px`);
    assert.equal(previewOrder.docOrderBefore, true, `Expected period-agenda-week before preview-analytics-disclosure in DOM at ${width}px`);
    assert.equal(previewOrder.visualOrderBefore, true, `Expected period-agenda-week visually above preview-analytics-disclosure at ${width}px`);
    assert.equal(previewOrder.disclosureOpen, false, `Expected preview-analytics-disclosure collapsed by default at ${width}px`);

    const reportText = await page.$eval('[data-testid="period-coach-report"]', el => el.textContent);
    assert.match(reportText, /前期表現回顧與鼓勵/);
    assert.match(reportText, /本期重點提醒/);
    assert.match(reportText, /本段訓練藍圖/);
    assert.match(reportText, /執行檢核與調整建議/);

    // Expand preview-analytics-disclosure -> period-analytics-charts becomes visible
    await page.click('[data-testid="preview-analytics-disclosure"] > summary');
    await page.waitForSelector('[data-testid="period-analytics-charts"]', { visible: true });
    await assertNoOverflow('AI draft preview (report + expanded charts)');

    // Apply plan -> saved overview shows coach report & collapsible overview-analytics-disclosure
    await page.click('[data-testid="period-plan-apply"]');
    await page.waitForSelector('[data-testid="overview-analytics-disclosure"]', { visible: true });
    await page.waitForSelector('[data-testid="period-coach-report"]', { visible: true });
    const overviewInitiallyOpen = await page.$eval('[data-testid="overview-analytics-disclosure"]', el => el.open);
    assert.equal(overviewInitiallyOpen, false, `Expected overview-analytics-disclosure collapsed initially at ${width}px`);
    await page.click('[data-testid="overview-analytics-disclosure"] > summary');
    await page.waitForSelector('[data-testid="period-analytics-charts"]', { visible: true });
    await assertNoOverflow('Saved overview (report + expanded charts)');

    // Reload -> persisted plan, coach report & overview-analytics-disclosure survive
    await page.reload({ waitUntil: 'networkidle2' });
    await clickNavPlan();
    await page.waitForSelector('[data-testid="period-coach-report"]', { visible: true });
    await page.waitForSelector('[data-testid="overview-analytics-disclosure"]', { visible: true });
    await page.click('[data-testid="overview-analytics-disclosure"] > summary');
    await page.waitForSelector('[data-testid="period-analytics-charts"]', { visible: true });
    await assertNoOverflow('Reloaded saved overview');

    assert.deepEqual(externalRequests, [], `Unexpected external requests at ${width}px: ${externalRequests.join(', ')}`);
    assert.deepEqual(errors, [], `Page errors at ${width}px: ${errors.join('; ')}`);

    await page.close();
  }
  console.log('AI period planner Plan B smoke passed at 320, 390, 1440px (fixed-schedule disclosure + Free care recovery + BYOK AI + preview order + charts + reload persistence)');
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
