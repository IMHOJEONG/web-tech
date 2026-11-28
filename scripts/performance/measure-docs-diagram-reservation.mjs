import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";

const require = createRequire(process.cwd() + "/apps/docs/package.json");
const { chromium, firefox, webkit } = require("@playwright/test");
const [origin, route, mode = "contrast"] = process.argv.slice(2);
assert.ok(["contrast", "webkit", "candidate"].includes(mode));
assert.ok(["127.0.0.1", "heap-forge.app"].includes(new URL(origin).hostname));
assert.ok(route.startsWith("/") && !route.startsWith("//"));
const output = [];
for (const [engine, type] of Object.entries(
  mode === "contrast"
    ? { chromium }
    : mode === "webkit"
      ? { webkit }
      : { chromium, firefox, webkit },
)) {
  const browser = await type.launch({ timeout: 12000 });
  try {
    for (const width of [390, 1280]) {
      for (const dimensions of mode === "contrast" ? [false, true] : [false]) {
        const context = await browser.newContext({
          viewport: { width, height: 850 },
          serviceWorkers: "block",
        });
        try {
          let release;
          const gate = new Promise((resolve) => {
            release = resolve;
          });
          let received;
          const imageRequested = new Promise((resolve) => {
            received = resolve;
          });
          await context.route("**/*", async (route) => {
            const url = new URL(route.request().url());
            if (
              url.origin !== origin ||
              !["GET", "HEAD"].includes(route.request().method())
            )
              return route.abort();
            if (engine === "webkit" && url.pathname.endsWith(".woff2"))
              return route.abort();
            if (
              /\/diagrams\/http-response-stages(?:-wide)?\.png$/.test(
                url.pathname,
              )
            ) {
              received();
              await gate;
            }
            return route.continue();
          });
          await context.addInitScript((dimensions) => {
            const queries = () =>
              document.querySelector(
                'picture.mdx-diagram source[srcset*="http-response-stages-wide.png"]',
              );
            if (dimensions) {
              const observer = new MutationObserver(() => {
                const source = queries();
                if (!source) return;
                source.setAttribute("width", "1600");
                source.setAttribute("height", "540");
                observer.disconnect();
              });
              observer.observe(document, { childList: true, subtree: true });
            }
            window.measureKnownDiagram = () => {
              const source = queries();
              const image = source.parentElement.querySelector("img");
              const rect = image.getBoundingClientRect();
              return {
                height: rect.height,
                width: rect.width,
                top: rect.top,
                after:
                  source.parentElement
                    .closest("p")
                    ?.nextElementSibling?.getBoundingClientRect().top ?? null,
                sourceWidth: source.getAttribute("width"),
                sourceHeight: source.getAttribute("height"),
                loaded: image.complete && image.naturalWidth > 0,
                landscape: image.currentSrc.endsWith("-wide.png"),
              };
            };
          }, dimensions);
          const page = await context.newPage();
          assert.equal(
            (
              await page.goto(origin + route, {
                waitUntil: "commit",
                timeout: 20000,
              })
            ).status(),
            200,
          );
          const source = page
            .locator(
              'picture.mdx-diagram source[srcset*="http-response-stages-wide.png"]',
            )
            .first();
          await source.waitFor({ state: "attached", timeout: 20000 });
          let timer;
          try {
            await Promise.race([
              imageRequested,
              new Promise((_, reject) => {
                timer = setTimeout(
                  () =>
                    reject(new Error("The diagram did not request its source")),
                  15000,
                );
              }),
            ]);
          } finally {
            clearTimeout(timer);
          }
          await page.evaluate(async () => {
            await new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            );
          });
          const before = await page.evaluate(() =>
            window.measureKnownDiagram(),
          );
          assert.equal(before.loaded, false);
          release();
          await page.waitForFunction(
            () => window.measureKnownDiagram().loaded,
            null,
            { timeout: 20000 },
          );
          await delay(150);
          const after = await page.evaluate(() => window.measureKnownDiagram());
          const heightDelta = after.height - before.height;
          console.error(
            JSON.stringify({ engine, width, before, after, heightDelta }),
          );
          if (mode !== "contrast") {
            assert.equal(before.sourceWidth, "1600");
            assert.equal(before.sourceHeight, "540");
            assert.equal(after.landscape, width === 1280);
            assert.ok(
              Math.abs(heightDelta) < 1,
              `${engine} ${width}: height changed by ${heightDelta}px`,
            );
          }
          output.push({
            engine,
            width,
            dimensions,
            before,
            after,
            heightDelta,
          });
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}
console.log(JSON.stringify(output, null, 2));
