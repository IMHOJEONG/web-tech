import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const [target, checkout, count = "3", testMode = "baseline"] =
  process.argv.slice(2);
const address = new URL(target);
const url = address.origin;
assert.ok(
  address.hostname === (testMode === "public" ? "heap-forge.app" : "127.0.0.1"),
);
assert.ok(
  Number.isSafeInteger(Number(count)) && Number(count) >= 1,
  "Use a positive repetition count.",
);
const app = resolve(checkout, "apps/docs");
const require = createRequire(join(app, "package.json"));
const { chromium } = require("@playwright/test");
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const sourceFont = await readFile(
  join(app, "public/fonts/NotoSansKRVariable.woff2"),
);
const publicMode = testMode === "public";
const assets = join(app, ".next/static/media");
const notoDigest = digest(sourceFont);
const notoFiles = [];
for (const file of publicMode ? [] : await readdir(assets)) {
  if (
    file.endsWith(".woff2") &&
    digest(await readFile(join(assets, file))) === notoDigest
  ) {
    notoFiles.push(`/_next/static/media/${file}`);
  }
}
assert.ok(publicMode || notoFiles.length > 0);

function observe({ css, publicMode }) {
  const metrics = { lcp: [], shifts: [], element: null, firstGeometry: null };
  const summarize = (node) =>
    node && {
      tag: node.tagName,
      region: node.closest?.("main") ? "main" : "shell",
      fixtureImage:
        node.getAttribute?.("alt")?.startsWith("Synthetic gradient") ?? false,
    };
  const geometry = () => {
    const paragraph = document.querySelector("main p.mdx-p");
    if (!paragraph) return null;
    const range = document.createRange();
    range.selectNodeContents(paragraph);
    return {
      lines: new Set(
        Array.from(range.getClientRects(), (rect) => Math.round(rect.top)),
      ).size,
      height: paragraph.getBoundingClientRect().height,
      top: paragraph.getBoundingClientRect().top,
      fonts: document.fonts.status,
      time: performance.now(),
    };
  };
  const drain = [];
  const watch = (type, receive) => {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) return;
    const observer = new PerformanceObserver((list) =>
      list.getEntries().forEach(receive),
    );
    observer.observe({ type, buffered: true });
    drain.push(() => observer.takeRecords().forEach(receive));
  };
  watch("largest-contentful-paint", (e) =>
    metrics.lcp.push({
      time: e.startTime,
      renderTime: e.renderTime,
      loadTime: e.loadTime,
      size: e.size,
      node: summarize(e.element),
    }),
  );
  watch("layout-shift", (e) => {
    if (!e.hadRecentInput)
      metrics.shifts.push({
        time: e.startTime,
        score: e.value,
        sources: e.sources.slice(0, 4).map((source) => ({
          node: summarize(source.node),
          deltaY: source.currentRect.y - source.previousRect.y,
        })),
      });
  });
  watch("element", (e) => {
    if (e.identifier === "docs-first-paragraph")
      metrics.element ??= e.startTime;
  });
  let cssApplied = false;
  const mutations = new MutationObserver(() => {
    if (css && !cssApplied && document.head) {
      cssApplied = true;
      const style = document.createElement("style");
      style.textContent = css;
      document.head.append(style);
    }
    const target = document.querySelector("main p.mdx-p");
    if (target) {
      target.setAttribute("elementtiming", "docs-first-paragraph");
      requestAnimationFrame(() => {
        metrics.firstGeometry = geometry();
      });
      if (!css || cssApplied) mutations.disconnect();
    }
  });
  mutations.observe(document, { childList: true, subtree: true });
  window.__productionCwv = () => {
    drain.forEach((receive) => receive());
    const lastGeometry = geometry();
    let cls = 0;
    let score = 0;
    let start = -Infinity;
    let previous = -Infinity;
    for (const shift of metrics.shifts) {
      if (shift.time - start >= 5000 || shift.time - previous >= 1000) {
        start = shift.time;
        score = 0;
      }
      score += shift.score;
      previous = shift.time;
      cls = Math.max(cls, score);
    }
    const images = [
      ...document.querySelectorAll(
        publicMode ? "main img.mdx-img" : 'main img[alt^="Synthetic gradient"]',
      ),
    ].map((img) => {
      const source = new URL(img.currentSrc || img.src);
      const box = img.getBoundingClientRect();
      return {
        optimized: source.pathname === "/_next/image",
        selectedWidth: source.searchParams.get("w"),
        width: img.getAttribute("width"),
        height: img.getAttribute("height"),
        renderedWidth: box.width,
        renderedTop: box.top,
        loading: img.loading,
        fetchPriority: img.fetchPriority,
        sizes: img.sizes,
        transferred: img.complete && img.naturalWidth > 0,
        currentSrc: source.pathname + source.search,
      };
    });
    const resources = performance.getEntriesByType("resource").map((e) => ({
      path: new URL(e.name).pathname + new URL(e.name).search,
      start: e.startTime,
      responseEnd: e.responseEnd,
      bytes: e.encodedBodySize,
    }));
    return {
      ...metrics,
      lastGeometry,
      cls,
      images,
      resources,
      lcpLast: metrics.lcp.at(-1),
      ttfb: performance.getEntriesByType("navigation")[0].responseStart,
    };
  };
}

const modes = {
  baseline: "",
  font: ":lang(ko) { font-size-adjust: ch-width from-font; }",
  fontXHeight: ":lang(ko) { font-size-adjust: from-font; }",
};
assert.ok(testMode in modes || ["font-block", "public"].includes(testMode));
const publicRoutes = {
  image: "/docs/category/be/node-js/http-response-streaming-lab",
  text: "/docs/ui-ux/form-error-recovery",
};
const browser = await chromium.launch();
const results = [];
try {
  for (let repetition = 1; repetition <= Number(count); repetition++) {
    for (const width of [390, 1280]) {
      const scenarios = [
        ["ko", "image"],
        ["ko", "text"],
        ["en", "image"],
        ["en", "text"],
      ];
      for (const [locale, kind] of scenarios) {
        if (!publicMode && testMode !== "baseline" && locale !== "ko") continue;
        const context = await browser.newContext({
          viewport: { width, height: width === 390 ? 844 : 850 },
          deviceScaleFactor: width === 390 ? 2 : 1,
          isMobile: width === 390,
          hasTouch: width === 390,
          serviceWorkers: "block",
          locale: locale === "ko" ? "ko-KR" : "en-US",
        });
        try {
          await context.route("**/*", (route) => {
            const request = new URL(route.request().url());
            if (
              !["GET", "HEAD"].includes(route.request().method()) ||
              request.origin !== url ||
              (testMode === "font-block" &&
                notoFiles.includes(request.pathname))
            ) {
              return route.abort();
            }
            return route.continue();
          });
          await context.addInitScript(observe, {
            css: modes[testMode] || "",
            publicMode,
          });
          const page = await context.newPage();
          const cdp = await context.newCDPSession(page);
          await cdp.send("Network.enable");
          await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
          await cdp.send("Network.emulateNetworkConditions", {
            offline: false,
            latency: 80,
            downloadThroughput: 200000,
            uploadThroughput: 100000,
            connectionType: "cellular3g",
          });
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: 2 });
          const imageResponses = [];
          page.on("response", (response) => {
            const target = new URL(response.url());
            if (
              target.pathname !== "/_next/image" &&
              !target.pathname.startsWith("/cwv-fixture/")
            )
              return;
            const headers = response.headers();
            imageResponses.push({
              path: target.pathname + target.search,
              status: response.status(),
              type: headers["content-type"],
              cache: headers["x-nextjs-cache"],
              bytes: Number(headers["content-length"]) || null,
            });
          });
          const route = publicMode
            ? publicRoutes[kind]
            : `/docs/web/cwv-${locale}-${kind}`;
          const response = await page.goto(`${url}/${locale}${route}`, {
            waitUntil: "domcontentloaded",
            timeout: 45000,
          });
          assert.equal(response.status(), 200);
          await page
            .locator("main p.mdx-p")
            .first()
            .waitFor({ timeout: 10000 });
          await page.waitForFunction(
            () => document.fonts.status === "loaded",
            null,
            { timeout: 25000 },
          );
          if (kind === "image" && !publicMode)
            await page.waitForFunction(
              () =>
                document.querySelector('main img[alt="Synthetic gradient"]')
                  ?.naturalWidth > 0,
              null,
              { timeout: 12000 },
            );
          await page.waitForTimeout(900);
          const { resources, ...sample } = await page.evaluate(() =>
            window.__productionCwv(),
          );
          assert.equal(await page.locator("html").getAttribute("lang"), locale);
          if (!publicMode)
            assert.equal(sample.images.length, kind === "image" ? 2 : 0);
          assert.ok(sample.lcpLast);
          assert.ok(
            sample.element !== null,
            "Element Timing must observe the first article paragraph",
          );
          results.push({
            repetition,
            locale,
            kind,
            width,
            ...sample,
            noto: resources.filter((e) =>
              publicMode
                ? e.path.endsWith(".woff2") && e.bytes === sourceFont.length
                : notoFiles.includes(e.path),
            ),
            optimizedImages: imageResponses,
            imageTiming: resources.filter(
              (e) =>
                e.path.startsWith("/_next/image?") ||
                e.path.startsWith("/cwv-fixture/"),
            ),
          });
          process.stderr.write(
            `${testMode} ${locale} ${kind} ${width} ${repetition}: LCP ${Math.round(sample.lcpLast.time)}ms ${sample.lcpLast.node?.tag} / CLS ${sample.cls.toFixed(4)}\n`,
          );
        } finally {
          await context.close();
        }
      }
    }
  }
  console.log(
    JSON.stringify(
      {
        version: browser.version(),
        notoBytes: sourceFont.length,
        notoDigest,
        testMode,
        results,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
