import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { performance } from "node:perf_hooks";

const require = createRequire(`${process.cwd()}/apps/docs/package.json`);
const { chromium, expect } = require("@playwright/test");
const [origin = "https://heap-forge.app", repetitions = "3", plan = "public"] =
  process.argv.slice(2);
assert.ok(["public", "radar"].includes(plan), "Use public or radar.");
assert.equal(
  origin,
  plan === "radar"
    ? "https://vuln-radar-service.vercel.app"
    : "https://heap-forge.app",
);
assert.ok(
  Number.isSafeInteger(Number(repetitions)) && Number(repetitions) >= 1,
);
const radar = plan === "radar";
const routes =
  plan === "public"
    ? { index: "/ko/docs", article: "/ko/docs/ui-ux/form-error-recovery" }
    : { overview: "/overview", feed: "/feed" };
const deployedSdk = new Map([
  ["/27263054ec224cc3/script.js", "vercel-analytics"],
  ["/70edc944da847b5f/script.js", "vercel-speed-insights"],
]);
const assets = (url) => {
  if (!url || !/^https?:/.test(url)) return null;
  const u = new URL(url);
  if (u.origin === origin && deployedSdk.has(u.pathname))
    return { group: deployedSdk.get(u.pathname), name: "script.js" };
  if (
    u.hostname === "static.cloudflareinsights.com" &&
    u.pathname.startsWith("/beacon.min.js")
  )
    return { group: "cloudflare-insights", name: "beacon.min.js" };
  if (
    u.pathname.includes("/_vercel/insights/") ||
    u.hostname === "va.vercel-scripts.com"
  )
    return { group: "vercel-analytics", name: u.pathname.split("/").at(-1) };
  if (
    u.pathname.includes("/_vercel/speed-insights/") ||
    u.hostname === "vitals.vercel-insights.com"
  )
    return {
      group: "vercel-speed-insights",
      name: u.pathname.split("/").at(-1),
    };
  if (u.origin === origin && u.pathname.includes("/_next/static/"))
    return { group: "next-script", name: u.pathname.split("/").at(-1) };
  if (
    u.origin === origin &&
    u.pathname.startsWith("/assets/") &&
    u.pathname.endsWith(".js")
  )
    return { group: "vite-app-script", name: u.pathname.split("/").at(-1) };
  if (u.origin === origin)
    return { group: "document-or-other-local", name: "local" };
  if (u.hostname === "unpkg.com" && /react-(scan|grab)/.test(u.pathname))
    return {
      group: "development-inspection",
      name: u.pathname.includes("react-grab") ? "react-grab" : "react-scan",
    };
  return { group: "other-external", name: "external" };
};

function observe() {
  const frames = [];
  const lcps = [];
  const supported = PerformanceObserver.supportedEntryTypes;
  if (supported.includes("long-animation-frame")) {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        frames.push({
          duration: e.duration,
          blockingDuration: e.blockingDuration,
          scripts: e.scripts.map((s) => ({
            url: s.sourceURL,
            duration: s.duration,
            type: s.invokerType,
          })),
        });
      }
    }).observe({ type: "long-animation-frame", buffered: true });
  }
  if (supported.includes("largest-contentful-paint")) {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries())
        lcps.push({ time: e.startTime, tag: e.element?.tagName });
    }).observe({ type: "largest-contentful-paint", buffered: true });
  }
  window.readInitialScriptTiming = () => ({
    frames,
    lcp: lcps.at(-1) ?? null,
    ttfb: performance.getEntriesByType("navigation")[0]?.responseStart ?? null,
  });
}

function summarizeCpu(profile) {
  const nodes = new Map(profile.nodes.map((node) => [node.id, node.callFrame]));
  const buckets = new Map();
  for (const [i, id] of (profile.samples ?? []).entries()) {
    const frame = nodes.get(id);
    if (
      !frame ||
      /^\((idle|program|garbage collector)\)$/.test(frame.functionName)
    )
      continue;
    const a = assets(frame.url) ?? {
      group: "unattributed",
      name: "unattributed",
    };
    const key = `${a.group}/${a.name}`;
    const row = buckets.get(key) ?? { ...a, sampledSelfMs: 0 };
    row.sampledSelfMs += (profile.timeDeltas?.[i] ?? 0) / 1000;
    buckets.set(key, row);
  }
  return [...buckets.values()].sort(
    (a, b) => b.sampledSelfMs - a.sampledSelfMs,
  );
}

const browser = await chromium.launch({ timeout: 12000 });
try {
  for (let repetition = 1; repetition <= Number(repetitions); repetition++) {
    for (const width of [390, 1280]) {
      for (const [pageKind, pathname] of Object.entries(routes)) {
        const modes =
          plan === "public" && width === 390
            ? ["baseline", "withoutSdkScripts"]
            : ["baseline"];
        if (repetition % 2 === 0) modes.reverse();
        for (const mode of modes) {
          const context = await browser.newContext({
            viewport: { width, height: 850 },
            isMobile: width === 390,
            hasTouch: width === 390,
            deviceScaleFactor: width === 390 ? 2 : 1,
            locale: "ko-KR",
            serviceWorkers: "block",
          });
          const tagsRequested = new Set();
          try {
            await context.route("**/*", (route) => {
              const request = route.request();
              const u = new URL(request.url());
              const a = assets(request.url());
              if (request.resourceType() === "script" && a)
                tagsRequested.add(a.group);
              if (
                !["GET", "HEAD"].includes(request.method()) ||
                (/\/(view|vitals|event)(?:\/|$)/.test(u.pathname) &&
                  a?.group.startsWith("vercel-"))
              )
                return route.abort();
              if (
                mode === "withoutSdkScripts" &&
                request.resourceType() === "script" &&
                a?.group.startsWith("vercel-")
              )
                return route.abort();
              if (u.origin !== origin && request.resourceType() !== "script")
                return route.abort();
              return route.continue();
            });
            await context.addInitScript(observe);
            const page = await context.newPage();
            const runtimeMarkers = [];
            page.on("response", (response) => {
              if (
                assets(response.url())?.group !== "next-script" ||
                response.status() !== 200 ||
                response.request().resourceType() !== "script"
              )
                return;
              runtimeMarkers.push(
                response
                  .text()
                  .then((body) => ({
                    name: assets(response.url()).name,
                    reactDom: body.includes("react-dom"),
                    reactError: body.includes("Minified React error"),
                    searchDrawerMarker: body.includes("search-drawer-trigger"),
                  }))
                  .catch(() => null),
              );
            });
            const cdp = await context.newCDPSession(page);
            let phase = "boot";
            const requests = new Map();
            cdp.on(
              "Network.responseReceived",
              ({ requestId, type, response, timestamp }) => {
                if (type !== "Script" && !/javascript/.test(response.mimeType))
                  return;
                const a = assets(response.url);
                if (!a) return;
                requests.set(requestId, {
                  ...a,
                  phase,
                  status: response.status,
                  encoding:
                    Object.entries(response.headers).find(
                      ([k]) => k.toLowerCase() === "content-encoding",
                    )?.[1] ?? null,
                  timestamp,
                });
              },
            );
            cdp.on(
              "Network.loadingFinished",
              ({ requestId, encodedDataLength }) => {
                const entry = requests.get(requestId);
                if (entry) entry.transferBytes = encodedDataLength;
              },
            );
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
            await cdp.send("Profiler.enable");
            await cdp.send("Profiler.setSamplingInterval", { interval: 1000 });
            await cdp.send("Profiler.start");

            const t0 = performance.now();
            const response = await page.goto(origin + pathname, {
              waitUntil: "commit",
              timeout: 45000,
            });
            assert.equal(response.status(), 200);
            const trigger = page.getByTestId("search-drawer-trigger");
            if (radar)
              await page.waitForFunction(
                () =>
                  document.querySelector("main") &&
                  document.querySelector('nav a[href="/feed"]'),
                null,
                { timeout: 35000 },
              );
            else await expect(trigger).toBeEnabled({ timeout: 35000 });
            const readyMs = performance.now() - t0;
            await page.waitForTimeout(1600);
            const timings = await page.evaluate(() =>
              window.readInitialScriptTiming(),
            );
            const { metrics: bootMetrics } = await cdp.send(
              "Performance.getMetrics",
            );
            const { profile } = await cdp.send("Profiler.stop");
            let drawerFocusMs = null;
            if (!radar) {
              phase = "drawer";
              await trigger.focus();
              const afterClick = performance.now();
              await page.keyboard.press("Enter");
              const dialog = page.getByRole("dialog");
              const field = dialog.locator("input");
              await expect(field).toBeFocused({ timeout: 15000 });
              drawerFocusMs = performance.now() - afterClick;
              await page.keyboard.press("Escape");
              await expect(dialog).toHaveCount(0, { timeout: 15000 });
              await expect(trigger).toBeFocused();
            }
            const playwrightScripts = [...requests.values()].map(
              ({ timestamp, ...row }) => row,
            );
            if (plan === "public") {
              const expected = ["vercel-analytics", "vercel-speed-insights"];
              for (const a of expected)
                assert.ok(tagsRequested.has(a), `missing SDK request ${a}`);
              for (const a of expected)
                assert.equal(
                  playwrightScripts.some(
                    (s) => s.group === a && s.status === 200,
                  ),
                  mode === "baseline",
                  `SDK control ${a}`,
                );
            }
            const recorded = {
              originKind: plan,
              page: pageKind,
              mode,
              width,
              repetition,
              readyMs,
              drawerFocusMs,
              timings: {
                lcp: timings.lcp,
                ttfb: timings.ttfb,
                frames: timings.frames.map((f) => ({
                  ...f,
                  scripts: f.scripts.map(({ url, ...s }) => ({
                    ...s,
                    ...(assets(url) ?? { group: "unattributed" }),
                  })),
                })),
              },
              metricsMs: Object.fromEntries(
                bootMetrics
                  .filter((x) =>
                    [
                      "ScriptDuration",
                      "TaskDuration",
                      "LayoutDuration",
                      "RecalcStyleDuration",
                    ].includes(x.name),
                  )
                  .map((x) => [x.name, x.value * 1000]),
              ),
              scripts: playwrightScripts,
              tagsRequested: [...tagsRequested],
              cpu: summarizeCpu(profile),
              runtimeMarkers: await Promise.all(runtimeMarkers),
            };
            console.log(JSON.stringify(recorded));
            process.stderr.write(
              `${plan} ${pageKind} ${width} ${mode} #${repetition}: ready ${Math.round(readyMs)}ms, drawer ${Math.round(drawerFocusMs)}ms\n`,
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
