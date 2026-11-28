import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { performance as hostClock } from "node:perf_hooks";

const require = createRequire(process.cwd() + "/apps/docs/package.json");
const { chromium, expect } = require("@playwright/test");
const [baseline, candidate, count = "3"] = process.argv.slice(2);
const repetitions = Number(count);
const variants = [baseline, candidate].map((value) => new URL(value).origin);
assert.ok(variants.every((value) => new URL(value).hostname === "127.0.0.1"));
assert.notEqual(...variants);
assert.ok(
  Number.isSafeInteger(repetitions) && repetitions >= 1,
  "Use a positive repetition count.",
);
const paths = { index: "/ko/docs", article: "/ko/docs/web/cwv-ko-text" };
const testIds = [
  "root",
  "header",
  "page",
  "footer",
  "top-loader",
  "bottom-nav",
  "header-search",
  "header-navigation",
  "header-mobile-nav",
  "header-locale",
  "header-theme",
];

function installProbe() {
  const marks = { readyMs: null, bodyMs: null };
  const frames = [];
  function recordFrames(entries) {
    for (const frame of entries) {
      frames.push({
        start: frame.startTime,
        duration: frame.duration,
        blockingMs: frame.blockingDuration,
      });
    }
  }
  let frameObserver;
  if (
    PerformanceObserver.supportedEntryTypes.includes("long-animation-frame")
  ) {
    frameObserver = new PerformanceObserver((list) =>
      recordFrames(list.getEntries()),
    );
    frameObserver.observe({ type: "long-animation-frame", buffered: true });
  }
  const watch = new MutationObserver(() => {
    const trigger = document.querySelector(
      '[data-testid="search-drawer-trigger"]',
    );
    if (trigger && !trigger.disabled) marks.readyMs ??= performance.now();
    if (document.querySelector("main h1, main .mdx-wrapper"))
      marks.bodyMs ??= performance.now();
    if (marks.readyMs !== null && marks.bodyMs !== null) watch.disconnect();
  });
  watch.observe(document, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled"],
  });
  window.readHydrationProbe = () => {
    if (frameObserver) recordFrames(frameObserver.takeRecords());
    const navigation = performance.getEntriesByType("navigation")[0];
    const context = {
      ttfbMs: navigation?.responseStart ?? null,
      ...marks,
      frames,
      commits: window.__docsHydration ?? [],
    };
    performance.mark("docs-hydration-boot-stop");
    return context;
  };
}

function evalStats(entries) {
  const marker = entries.find((row) => row.name === "docs-hydration-boot-stop");
  if (!marker)
    return { evaluationMs: null, scriptEvents: null, threadsVerified: false };
  const events = entries.filter(
    (row) =>
      row.name === "EvaluateScript" &&
      row.ph === "X" &&
      row.pid === marker.pid &&
      row.tid === marker.tid &&
      row.ts <= marker.ts &&
      row.dur >= 0,
  );
  if (!events.length)
    return { evaluationMs: null, scriptEvents: 0, threadsVerified: true };
  const spans = events
    .map((row) => [row.ts, Math.min(marker.ts, row.ts + row.dur)])
    .sort((a, b) => a[0] - b[0]);
  let total = 0,
    until = 0;
  for (const [start, end] of spans) {
    total += Math.max(0, end - Math.max(start, until));
    until = Math.max(until, end);
  }
  return {
    evaluationMs: total / 1000,
    scriptEvents: events.length,
    threadsVerified: true,
  };
}

function keyboardResult(query) {
  return {
    query,
    count: 2,
    suggestions: [],
    results: [1, 2].map((index) => ({
      id: `fixture-${index}`,
      title: `React 렌더링 합성 표본 ${index}`,
      summary: "Controlled synthetic document",
      href: `/docs/web/react-hydration-fixture-0${index}`,
      section: "Web",
      readMinutes: 3,
    })),
  };
}

async function verifyDrawer(page, exhaustive) {
  const trigger = page.getByTestId("search-drawer-trigger");
  await trigger.focus();
  const start = hostClock.now();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("searchbox");
  await expect(input).toBeFocused();
  const focusMs = hostClock.now() - start;
  if (exhaustive) {
    await input.fill("React");
    const links = dialog.getByRole("list").getByRole("link");
    await expect(links).toHaveCount(2);
    await input.press("ArrowDown");
    await expect(links.nth(0)).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(links.nth(1)).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(links.nth(0)).toBeFocused();
    await input.focus();
    for (const target of [
      dialog.getByRole("button", { name: "검색어 지우기" }),
      dialog.locator('button[type="submit"]'),
      links.nth(0),
      links.nth(1),
    ]) {
      await page.keyboard.press("Tab");
      await expect(target).toBeFocused();
    }
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  if (exhaustive) {
    await page.keyboard.press("Enter");
    await expect(input).toBeFocused();
    await input.fill("React");
    await page.evaluate(() => {
      document.documentElement.dataset.hydrationNavigationProbe =
        "same-document";
    });
    await input.press("Enter");
    await expect(page).toHaveURL(new RegExp("/ko/docs\\?q=React$"), {
      timeout: 15000,
    });
    await expect(page.getByRole("main").locator('input[name="q"]')).toHaveValue(
      "React",
    );
    await expect(page.locator("html")).toHaveAttribute(
      "data-hydration-navigation-probe",
      "same-document",
    );
    await expect(dialog).toBeHidden();
  }
  return {
    focusMs,
    firstOpenAndEscape: true,
    fullKeyboardRegression: exhaustive,
  };
}

const browser = await chromium.launch({ timeout: 16000 });
try {
  for (let repetition = 1; repetition <= repetitions; repetition++) {
    for (const width of [390, 1280]) {
      for (const [pageKind, path] of Object.entries(paths)) {
        // Alternate which build is measured first for each repeated scenario.
        const order = repetition % 2 === 1 ? [0, 1] : [1, 0];
        for (const [index, build] of order.entries()) {
          const origin = variants[build];
          const variant = build === 0 ? "baseline" : "candidate";
          const context = await browser.newContext({
            viewport: { width, height: 850 },
            deviceScaleFactor: width === 390 ? 2 : 1,
            isMobile: width === 390,
            hasTouch: width === 390,
            serviceWorkers: "block",
            locale: "ko-KR",
          });
          try {
            await context.route("**/*", (route) => {
              const request = new URL(route.request().url());
              if (
                request.origin !== origin ||
                !["GET", "HEAD"].includes(route.request().method())
              )
                return route.abort();
              if (request.pathname === "/api/search/suggestions")
                return route.fulfill({
                  json: keyboardResult(request.searchParams.get("q") ?? ""),
                });
              return route.continue();
            });
            await context.addInitScript(installProbe);
            const page = await context.newPage();
            const cdp = await context.newCDPSession(page);
            const trace = [];
            cdp.on("Tracing.dataCollected", ({ value }) => {
              for (const row of value)
                if (
                  row.name === "EvaluateScript" ||
                  row.name === "docs-hydration-boot-stop"
                )
                  trace.push(row);
            });
            await cdp.send("Network.enable");
            await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
            await cdp.send("Network.emulateNetworkConditions", {
              offline: false,
              latency: 80,
              downloadThroughput: 200000,
              uploadThroughput: 100000,
              connectionType: "cellular3g",
            });
            await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
            await cdp.send("Performance.enable");
            await cdp.send("Tracing.start", {
              categories: "devtools.timeline,blink.user_timing",
              transferMode: "ReportEvents",
            });
            const response = await page.goto(origin + path, {
              waitUntil: "commit",
              timeout: 45000,
            });
            assert.equal(response.status(), 200);
            await expect(page.getByTestId("search-drawer-trigger")).toBeEnabled(
              { timeout: 30000 },
            );
            await expect(
              page.getByRole("main").locator("h1").first(),
            ).toBeVisible({ timeout: 20000 });
            await page.waitForTimeout(1200);
            const runtimeMs = Object.fromEntries(
              (await cdp.send("Performance.getMetrics")).metrics
                .filter((metric) =>
                  ["ScriptDuration", "TaskDuration", "LayoutDuration"].includes(
                    metric.name,
                  ),
                )
                .map((metric) => [metric.name, metric.value * 1000]),
            );
            const measured = await page.evaluate(() =>
              window.readHydrationProbe(),
            );
            assert.ok(measured.readyMs !== null);
            assert.ok(measured.bodyMs !== null);
            const initial = Object.fromEntries(
              testIds.map((id) => {
                const records = measured.commits.filter((c) => c.id === id);
                assert.ok(
                  records.length,
                  `production profiler did not record ${id}`,
                );
                return [
                  id,
                  {
                    commits: records.length,
                    actualMs: records.reduce((a, b) => a + b.actualDuration, 0),
                    firstCommitMs: records[0].commitTime,
                  },
                ];
              }),
            );
            const end = new Promise((resolve) =>
              cdp.once("Tracing.tracingComplete", resolve),
            );
            await cdp.send("Tracing.end");
            await end;
            const keyboard = await verifyDrawer(page, repetition === 1);
            console.log(
              JSON.stringify({
                version: browser.version(),
                variant,
                order: index + 1,
                repetition,
                width,
                page: pageKind,
                marks: {
                  ttfbMs: measured.ttfbMs,
                  bodyMs: measured.bodyMs,
                  readyMs: measured.readyMs,
                },
                runtimeMs,
                eval: evalStats(trace),
                frames: {
                  count: measured.frames.length,
                  longestBlockingMs: Math.max(
                    0,
                    ...measured.frames.map((f) => f.blockingMs),
                  ),
                },
                initial,
                keyboard,
              }),
            );
            console.error(
              `${variant} ${pageKind} ${width} #${repetition}: header ${initial.header.actualMs.toFixed(1)}ms, page ${initial.page.actualMs.toFixed(1)}ms, Drawer ${keyboard.focusMs.toFixed(0)}ms`,
            );
          } finally {
            await context.close();
          }
        }
      }
    }
  }
} finally {
  await browser.close();
}
