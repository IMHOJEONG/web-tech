import assert from "node:assert/strict";
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { format, resolveConfig } from "prettier";
import type { Browser, Page } from "@playwright/test";
import type { PrismaClient } from "../apps/vuln-radar-backend/generated/prisma/index.js";
import deploymentProxy from "../apps/vuln-radar/api/proxy.ts";
import { finishVerification } from "./verification-cleanup.mts";

const root = fileURLToPath(new URL("../", import.meta.url));
const backendDir = join(root, "apps/vuln-radar-backend");
const frontendDir = join(root, "apps/vuln-radar");
const backendRequire = createRequire(join(backendDir, "package.json"));
const frontendRequire = createRequire(join(frontendDir, "package.json"));
const browserRequire = createRequire(join(root, "apps/docs/package.json"));
const { chromium, expect } = browserRequire(
  "@playwright/test",
) as typeof import("@playwright/test");
const { PrismaPg } = backendRequire(
  "@prisma/adapter-pg",
) as typeof import("@prisma/adapter-pg");
const GeneratedPrisma = backendRequire("./generated/prisma/index.js")
  .PrismaClient as typeof PrismaClient;
const backendOrigin = "http://127.0.0.1:4310";
const frontendOrigin = "http://127.0.0.1:4311";
const image = "postgres:16-alpine";
const runId = randomUUID();
const container = `heap-forge-vuln-integration-${runId}`;
const token = randomBytes(32).toString("hex");
const password = randomBytes(24).toString("hex");
const privateValues = [token, password];
const redact = (value: string) =>
  privateValues.reduce(
    (text, secret) => text.split(secret).join("[redacted]"),
    value,
  );
const results: Array<{
  name: string;
  status: "passed" | "failed";
  durationMs: number;
}> = [];
const startedAt = new Date().toISOString();
const artifactStamp = startedAt.replace(/[:.]/g, "-");
const artifacts = join(
  root,
  `docs/verification/artifacts/${artifactStamp}-vuln-radar-integration.json`,
);
let interrupted = false;
let temp = "";
let dockerCreated = false;
let backend: ChildProcess | undefined;
let frontend: ChildProcess | undefined;
let browser: Browser | undefined;
let prisma: PrismaClient | undefined;
let backendEnv: NodeJS.ProcessEnv;
let mode = "database";
const logs: string[] = [];
let fatal: string | undefined;
let fixtureSummary: unknown;
let browserVersion: string | undefined;
let browserCredentialLeaks = 0;
const browserErrors: string[] = [];
const screenshots: Record<string, string> = {};
/** Executes bounded local commands, redacting credentials from failure messages. */
function command(bin: string, args: string[], cwd = root, env = process.env) {
  const result = spawnSync(bin, args, {
    cwd,
    env,
    encoding: "utf8",
    timeout: 120_000,
  });
  if (result.status !== 0) {
    throw new Error(
      redact(
        `${bin} ${args.join(" ")} failed: ${result.error?.message ?? result.stderr ?? result.stdout}`,
      ),
    );
  }
  return result.stdout.trim();
}

/** Records one assertion group before propagating a failure to the run report. */
async function check(name: string, task: () => Promise<void>) {
  const start = performance.now();
  try {
    assert.ok(!interrupted, "Integration verification interrupted");
    await task();
    results.push({
      name,
      status: "passed",
      durationMs: Math.round(performance.now() - start),
    });
    console.log(`[PASS] ${name}`);
  } catch (error) {
    results.push({
      name,
      status: "failed",
      durationMs: Math.round(performance.now() - start),
    });
    throw error;
  }
}

/** Tracks only children created by this run and retains bounded, redacted logs. */
function launch(args: string[], cwd: string, env: NodeJS.ProcessEnv) {
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  for (const stream of [child.stdout, child.stderr]) {
    stream?.on("data", (data: Buffer) => {
      logs.push(redact(data.toString()));
      if (logs.length > 100) logs.shift();
    });
  }
  return child;
}

/** Stops an owned child within a bounded grace period; never searches for other PIDs. */
async function stop(child: ChildProcess | undefined) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  child.kill("SIGTERM");
  for (
    let i = 0;
    i < 30 && child.exitCode === null && child.signalCode === null;
    i++
  )
    await delay(100);
  if (child.exitCode === null && child.signalCode === null)
    child.kill("SIGKILL");
  for (
    let i = 0;
    i < 20 && child.exitCode === null && child.signalCode === null;
    i++
  )
    await delay(100);
  assert.ok(
    child.exitCode !== null || child.signalCode !== null,
    "Owned process did not stop",
  );
}

/** Waits for the owned server with bounded requests and interrupt awareness. */
async function ready(url: string, child: ChildProcess) {
  for (let attempt = 0; attempt < 100; attempt++) {
    assert.ok(!interrupted, "Integration verification interrupted");
    assert.ok(
      child.exitCode === null && child.signalCode === null,
      `Server exited before ${url}`,
    );
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return;
    } catch {
      /* Wait for this run's server, not an unrelated process. */
    }
    await delay(100);
  }
  throw new Error(`Server readiness timed out: ${url}`);
}

/** Starts actual Nest modules on loopback and rejects an unexpected mock fallback. */
async function startBackend(database: boolean) {
  mode = database ? "database" : "mock";
  // Use the actual compiled module/bootstrap, but bind this verification server to loopback only.
  backend = launch(
    [
      "-e",
      `
    const { NestFactory } = require('@nestjs/core');
    const { AppModule } = require('./dist/src/app.module.js');
    const { applyAppBootstrap } = require('./dist/src/bootstrap/app-bootstrap.js');
    NestFactory.create(AppModule).then(async app => {
      applyAppBootstrap(app);
      await app.listen(4310, '127.0.0.1');
    }).catch(() => process.exit(1));
  `,
    ],
    backendDir,
    {
      ...backendEnv,
      DATABASE_URL: database ? backendEnv.DATABASE_URL : "",
      DIRECT_URL: database ? backendEnv.DIRECT_URL : "",
    },
  );
  await ready(`${backendOrigin}/api/health`, backend);
  const health = await (await fetch(`${backendOrigin}/api/health`)).json();
  assert.equal(
    health.storage,
    mode,
    "A database test must never silently pass using mock fallback",
  );
}

/** Checks real API responses without exposing the injected server token in evidence. */
async function api(path: string, proxy = false) {
  const response = await fetch(
    proxy
      ? `${frontendOrigin}/api/backend/${path}`
      : `${backendOrigin}/api/${path}`,
    {
      headers: proxy ? {} : { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    },
  );
  assert.equal(response.status, 200, `${path}: status`);
  const text = await response.text();
  assert.ok(!text.includes(token), "Token leaked in API body");
  return JSON.parse(text);
}

/** Invokes the deployment handler locally, restoring its temporary environment overrides. */
async function deploymentResponse(path: string, authorization?: string) {
  const previousOrigin = process.env.VULN_RADAR_BACKEND_ORIGIN;
  const previousToken = process.env.VULN_RADAR_BACKEND_API_TOKEN;
  process.env.VULN_RADAR_BACKEND_ORIGIN = backendOrigin;
  process.env.VULN_RADAR_BACKEND_API_TOKEN = token;
  const headers = new Headers();
  let status = 200;
  let body: string | Uint8Array | undefined;
  const response = {
    setHeader(name: string, value: string | string[]) {
      headers.set(name, Array.isArray(value) ? value.join(", ") : value);
    },
    status(code: number) {
      status = code;
      return response;
    },
    send(value?: string | Uint8Array) {
      body = value;
    },
  };
  try {
    const url = new URL("/api/proxy", frontendOrigin);
    url.searchParams.set("proxyPath", path);
    await deploymentProxy(
      new Request(url, {
        headers: authorization ? { Authorization: authorization } : undefined,
      }),
      response,
    );
    const text =
      typeof body === "string" ? body : new TextDecoder().decode(body);
    assert.ok(!text.includes(token), "Deployment handler leaked the token");
    return { status, headers, json: JSON.parse(text) };
  } finally {
    if (previousOrigin === undefined)
      delete process.env.VULN_RADAR_BACKEND_ORIGIN;
    else process.env.VULN_RADAR_BACKEND_ORIGIN = previousOrigin;
    if (previousToken === undefined)
      delete process.env.VULN_RADAR_BACKEND_API_TOKEN;
    else process.env.VULN_RADAR_BACKEND_API_TOKEN = previousToken;
  }
}

/** Creates a browser page that blocks external traffic and observes credential leaks. */
async function page() {
  assert.ok(browser);
  const current = await browser.newPage();
  current.on("pageerror", (error) => browserErrors.push(redact(error.message)));
  // Never replace API responses: normal browser traffic traverses the real Vite proxy and Nest server.
  await current.route("**/*", (route) =>
    new URL(route.request().url()).hostname === "127.0.0.1"
      ? route.continue()
      : route.abort(),
  );
  current.on("request", (request) => {
    if (
      JSON.stringify(request.headers()).includes(token) ||
      request.url().includes(token)
    )
      browserCredentialLeaks++;
  });
  return current;
}

const ids = {
  alpha: "CVE-2099-91001",
  beta: "CVE-2099-91002",
  gamma: "CVE-2099-91003",
};
const warning =
  "최신 정보를 가져오지 못해 마지막으로 불러온 목록을 표시합니다. 잠시 후 다시 시도해 주세요.";
const fullError = "취약점 피드를 불러오지 못했습니다.";
let outagePage: Page | undefined;

/** Builds isolated services and exercises real database, proxy, browser and outage flows. */
async function main() {
  assert.equal(
    process.versions.node.split(".")[0],
    "24",
    "Use repository Node 24",
  );
  for (const port of [4310, 4311]) {
    const { createServer } = await import("node:net");
    const probe = createServer();
    await new Promise<void>((resolve, reject) => {
      probe.once("error", reject);
      probe.listen(port, "127.0.0.1", resolve);
    });
    await new Promise<void>((resolve, reject) =>
      probe.close((error) => (error ? reject(error) : resolve())),
    );
  }
  temp = await mkdtemp(join(tmpdir(), "heap-forge-vuln-integration-"));
  await writeFile(
    join(temp, "postgres.env"),
    `POSTGRES_PASSWORD=${password}\nPOSTGRES_DB=integration_fixture\n`,
    { mode: 0o600 },
  );
  command("docker", [
    "run",
    "--pull=never",
    "--rm",
    "-d",
    "--name",
    container,
    "--label",
    `heap-forge.verification=${runId}`,
    "--env-file",
    join(temp, "postgres.env"),
    "-p",
    "127.0.0.1::5432",
    "--tmpfs",
    "/var/lib/postgresql/data:rw,noexec,nosuid,size=128m",
    image,
  ]);
  dockerCreated = true;
  const databasePort = command("docker", ["port", container, "5432/tcp"])
    .split(":")
    .at(-1);
  assert.ok(databasePort && /^\d+$/.test(databasePort));
  for (let attempt = 0; ; attempt++) {
    assert.ok(!interrupted, "Integration verification interrupted");
    const result = spawnSync(
      "docker",
      [
        "exec",
        container,
        "pg_isready",
        "-U",
        "postgres",
        "-d",
        "integration_fixture",
      ],
      { stdio: "ignore" },
    );
    if (result.status === 0) break;
    assert.ok(attempt < 100, "Postgres readiness timed out");
    await delay(100);
  }
  const databaseAddress = new URL(
    `postgresql://127.0.0.1:${databasePort}/integration_fixture`,
  );
  databaseAddress.username = "postgres";
  databaseAddress.password = password;
  const databaseUrl = databaseAddress.toString();
  backendEnv = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    DIRECT_URL: databaseUrl,
    SHADOW_DATABASE_URL: "",
    VULN_RADAR_API_TOKEN: token,
    INGEST_SCHEDULER_ENABLED: "false",
    INGEST_SYNC_ON_STARTUP: "false",
    NVD_API_KEY: "",
    APP_ENV: "integration",
    NODE_ENV: "test",
    PORT: "4310",
    CORS_ORIGIN: frontendOrigin,
    FRONTEND_ORIGIN: frontendOrigin,
  };
  command(
    process.execPath,
    [
      join(
        dirname(backendRequire.resolve("@nestjs/cli/package.json")),
        "bin/nest.js",
      ),
      "build",
    ],
    backendDir,
    backendEnv,
  );
  command(
    process.execPath,
    [
      join(
        dirname(backendRequire.resolve("prisma/package.json")),
        "build/index.js",
      ),
      "db",
      "push",
    ],
    backendDir,
    backendEnv,
  );
  prisma = new GeneratedPrisma({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  const now = new Date();
  for (const [cveId, title, priority, severity, isKev, offset] of [
    [
      ids.alpha,
      "Integration alpha critical fixture",
      "P0",
      "critical",
      true,
      1_000,
    ],
    [
      ids.beta,
      "Integration beta incomplete fixture",
      "P2",
      "high",
      false,
      2_000,
    ],
    [
      ids.gamma,
      "Integration gamma watchlist fixture",
      "P1",
      "medium",
      false,
      3_000,
    ],
  ] as const) {
    await prisma.vulnerability.create({
      data: {
        cveId,
        title,
        priority,
        severity,
        isKev,
        description:
          "Synthetic isolated integration fixture, not a real advisory.",
        publishedAt: now,
        lastModifiedAt: new Date(now.getTime() - offset),
        cvssScore: cveId === ids.beta ? null : 9.8,
        epssScore: cveId === ids.beta ? null : 0.8,
        epssPercentile: cveId === ids.beta ? null : 0.98,
        riskScore: isKev ? 95 : 30,
        ...(cveId === ids.beta
          ? {}
          : {
              watchMatches: {
                create: {
                  matchedValue: `integration-${isKev ? "alpha" : "gamma"}`,
                  watchlistEntry: {
                    create: {
                      type: "product",
                      value: `integration-${isKev ? "alpha" : "gamma"}`,
                    },
                  },
                },
              },
            }),
        ...(isKev
          ? {
              advisories: {
                create: {
                  source: "cisa-kev",
                  externalId: "synthetic-kev",
                  title: "Integration fixture advisory",
                  sourceUrl: "https://example.invalid/synthetic",
                  publishedAt: now,
                  lastModifiedAt: now,
                },
              },
            }
          : {}),
      },
    });
  }
  await startBackend(true);
  const vite = join(
    dirname(frontendRequire.resolve("vite/package.json")),
    frontendRequire("vite/package.json").name === "@voidzero-dev/vite-plus-core"
      ? "dist/vite/bin/vite.js"
      : "bin/vite.js",
  );
  const frontendEnv = {
    ...process.env,
    VULN_RADAR_BACKEND_ORIGIN: backendOrigin,
    VULN_RADAR_BACKEND_API_TOKEN: token,
    VITE_API_BASE_PATH: "/api/backend",
    VITE_APP_TITLE: "Global Vuln Radar",
    VITE_DEFAULT_ROUTE: "/overview",
    PATH: process.env.PATH,
  };
  command(
    process.execPath,
    [vite, "build", "--outDir", join(temp, "frontend")],
    frontendDir,
    frontendEnv,
  );
  await check(
    "server API token is absent from built browser assets",
    async () => {
      const assetsDir = join(temp, "frontend/assets");
      for (const asset of await readdir(assetsDir)) {
        if (/\.(js|css)$/.test(asset))
          assert.ok(
            !(await readFile(join(assetsDir, asset), "utf8")).includes(token),
            "Server token leaked into browser assets",
          );
      }
    },
  );
  frontend = launch(
    [
      vite,
      "preview",
      "--host",
      "127.0.0.1",
      "--port",
      "4311",
      "--strictPort",
      "--outDir",
      join(temp, "frontend"),
    ],
    frontendDir,
    frontendEnv,
  );
  await ready(frontendOrigin, frontend);
  browser = await chromium.launch();
  browserVersion = browser.version();

  await check(
    "actual Nest auth rejects absent and invalid tokens; real proxy supplies server token",
    async () => {
      const attempts: Record<string, string>[] = [
        {},
        { Authorization: "Bearer invalid-fixture" },
      ];
      for (const headers of attempts) {
        assert.equal(
          (await fetch(`${backendOrigin}/api/feed`, { headers })).status,
          401,
        );
      }
      assert.equal((await api("feed", true)).dataSource.kind, "database");
    },
  );
  await check(
    "Postgres feed/detail reliability and supporting endpoints match frontend contracts",
    async () => {
      const feed = await api("feed", true);
      assert.equal(feed.items.length, 3);
      const alpha = feed.items.find(
        (item: { cveId: string }) => item.cveId === ids.alpha,
      );
      const beta = feed.items.find(
        (item: { cveId: string }) => item.cveId === ids.beta,
      );
      assert.equal(alpha.reliability.level, "high");
      assert.equal(alpha.reliability.freshness.status, "fresh");
      assert.equal(beta.reliability.level, "low");
      assert.ok(beta.reliability.evidenceCompleteness.missing.includes("kev"));
      const detail = await api(`vulnerabilities/${ids.alpha}`, true);
      assert.deepEqual(detail.item.reliability, alpha.reliability);
      assert.equal(detail.item.advisories[0].source, "cisa-kev");
      for (const endpoint of ["overview", "kev", "watchlist", "ingest/status"])
        await api(endpoint, true);
      assert.equal(
        (
          await fetch(
            `${frontendOrigin}/api/backend/vulnerabilities/CVE-2099-99999`,
          )
        ).status,
        404,
      );
      fixtureSummary = {
        count: 3,
        items: feed.items.map(
          (item: { cveId: string; reliability: unknown }) => ({
            cveId: item.cveId,
            reliability: item.reliability,
          }),
        ),
      };
    },
  );

  await check(
    "deployment proxy handler maps rewritten feed/detail paths and preserves backend 401",
    async () => {
      const feed = await deploymentResponse("feed");
      assert.equal(feed.status, 200);
      assert.equal(feed.json.dataSource.kind, "database");
      assert.equal(feed.json.items.length, 3);
      const detail = await deploymentResponse(`vulnerabilities/${ids.alpha}`);
      assert.equal(detail.status, 200);
      assert.equal(detail.json.item.cveId, ids.alpha);
      assert.equal(
        (await deploymentResponse("feed", "Bearer invalid-fixture")).status,
        401,
      );
    },
  );

  await check(
    "overview parses all six real API contracts and renders the KEV matrix",
    async () => {
      const current = await page();
      try {
        await current.goto(`${frontendOrigin}/overview`);
        await expect(
          current.getByRole("heading", {
            name: "Global Vuln Radar",
            exact: true,
          }),
        ).toBeVisible();
        await expect(
          current.getByRole("heading", {
            name: "KNOWN EXPLOITED VULNERABILITIES (KEV) MATRIX",
            exact: true,
          }),
        ).toBeVisible();
        await expect(
          current.getByRole("heading", {
            name: "대시보드 데이터를 불러오지 못했습니다.",
            exact: true,
          }),
        ).toHaveCount(0);
        const refreshed = current.waitForResponse(
          (response) =>
            response.url().endsWith("/api/backend/overview") &&
            response.status() === 200,
        );
        await current
          .getByRole("button", { name: "새로고침", exact: true })
          .click();
        await refreshed;
        await expect(
          current.getByRole("button", { name: "새로고침", exact: true }),
        ).toBeEnabled();
      } finally {
        await current.close();
      }
    },
  );

  for (const width of [1280, 390]) {
    await check(
      `overview cold failures are isolated and retries target one API at ${width}px`,
      async () => {
        for (const [endpoint, panel] of [
          ["health", "health"],
          ["ingest/status", "ingest"],
          ["overview", "core"],
          ["feed", "feed"],
          ["kev", "kev"],
          ["watchlist", "watchlist"],
        ] as const) {
          const current = await page();
          let failing = true;
          const { promise: retryGate, resolve: release } =
            Promise.withResolvers<void>();
          let holdRetry: Promise<void> | undefined;
          const calls: Record<string, number> = {};
          try {
            await current.setViewportSize({ width, height: 900 });
            await current.route("**/api/backend/**", async (route) => {
              const path = new URL(route.request().url()).pathname.replace(
                "/api/backend/",
                "",
              );
              calls[path] = (calls[path] ?? 0) + 1;
              if (path === endpoint) {
                if (failing) {
                  // Exercise transport failures as well as ordinary HTTP errors.
                  if (endpoint === "feed")
                    return route.abort("internetdisconnected");
                  return route.fulfill({
                    status: 503,
                    json: { error: "synthetic panel failure" },
                  });
                }
                if (holdRetry) await holdRetry;
              }
              return route.continue();
            });
            await current.goto(`${frontendOrigin}/overview`);
            const failedPanel = current.locator(
              `[data-overview-panel="${panel}"]`,
            );
            await expect(failedPanel.getByRole("alert")).toBeVisible();
            const healthy = endpoint === "kev" ? "feed" : "kev";
            await expect(
              current
                .locator(`[data-overview-panel="${healthy}"]`)
                .getByRole("link")
                .first(),
            ).toBeVisible();
            await expect(
              current.getByRole("heading", {
                name: "대시보드 데이터를 불러오지 못했습니다.",
                exact: true,
              }),
            ).toHaveCount(0);
            await expect(failedPanel.locator("strong")).toHaveCount(0);
            await expect(
              current.getByRole("button", { name: "새로고침", exact: true }),
            ).toBeEnabled();
            const before = { ...calls };
            failing = false;
            holdRetry = retryGate;
            const retry = failedPanel.getByRole("button");
            await retry.click();
            await expect(retry).toBeDisabled();
            release();
            await expect(failedPanel.getByRole("alert")).toHaveCount(0);
            assert.equal(
              calls[endpoint],
              before[endpoint]! + 1,
              "One successful targeted retry",
            );
            for (const key of Object.keys(before).filter(
              (key) => key !== endpoint,
            )) {
              assert.equal(
                calls[key],
                before[key],
                `Retry must not refetch ${key}`,
              );
            }
            if (endpoint === "watchlist") {
              const screenshot = `${artifactStamp}-vuln-radar-partial-recovered-${width}.png`;
              await current.screenshot({
                path: join(root, "docs/verification/artifacts", screenshot),
                fullPage: true,
              });
              screenshots[`partial-recovered-${width}`] = screenshot;
            }
          } finally {
            release();
            await current.close();
          }
        }
      },
    );

    await check(
      `overview cached data survives each API failure and recovers at ${width}px`,
      async () => {
        for (const [endpoint, panel] of [
          ["health", "health"],
          ["ingest/status", "ingest"],
          ["overview", "core"],
          ["feed", "feed"],
          ["kev", "kev"],
          ["watchlist", "watchlist"],
        ] as const) {
          const current = await page();
          let failing = false;
          const calls: Record<string, number> = {};
          try {
            await current.setViewportSize({ width, height: 900 });
            await current.route("**/api/backend/**", (route) => {
              const path = new URL(route.request().url()).pathname.replace(
                "/api/backend/",
                "",
              );
              calls[path] = (calls[path] ?? 0) + 1;
              if (failing && path === endpoint) {
                // A 200 with an invalid contract is not a successful empty watchlist.
                if (endpoint === "watchlist")
                  return route.fulfill({ json: { entries: "invalid" } });
                return route.fulfill({
                  status: 503,
                  json: { error: "synthetic refetch failure" },
                });
              }
              return route.continue();
            });
            await current.goto(`${frontendOrigin}/overview`);
            const refresh = current.getByRole("button", {
              name: "새로고침",
              exact: true,
            });
            await expect(refresh).toBeEnabled();
            await expect(
              current
                .locator('[data-overview-panel="kev"]')
                .getByRole("link")
                .first(),
            ).toBeVisible();
            const target = current.locator(`[data-overview-panel="${panel}"]`);
            const content = target.locator("[data-overview-content]");
            const cachedText = await content.innerText();
            assert.ok(cachedText.length > 0);
            failing = true;
            await refresh.click();
            await expect(
              target.getByText(
                "갱신하지 못해 이전 데이터를 표시합니다. 최신 상태와 다를 수 있습니다.",
                { exact: true },
              ),
            ).toBeVisible();
            await expect(content).toHaveText(cachedText, {
              useInnerText: true,
            });
            await expect(
              target.getByText(/이 브라우저에서 마지막으로 받은 시각:/),
            ).toBeVisible();
            await expect(
              current.getByRole("heading", {
                name: "대시보드 데이터를 불러오지 못했습니다.",
                exact: true,
              }),
            ).toHaveCount(0);
            await expect(refresh).toBeEnabled();
            if (endpoint === "watchlist") {
              assert.equal(
                await current.evaluate(
                  () =>
                    document.documentElement.scrollWidth <= window.innerWidth,
                ),
                true,
                "Partial failure must not create page-level horizontal overflow",
              );
              const screenshot = `${artifactStamp}-vuln-radar-partial-stale-${width}.png`;
              await current.screenshot({
                path: join(root, "docs/verification/artifacts", screenshot),
                fullPage: true,
              });
              screenshots[`partial-stale-${width}`] = screenshot;
            }
            const before = { ...calls };
            failing = false;
            await target.getByRole("button").click();
            await expect(target.getByRole("status")).toHaveCount(0);
            await expect(content).not.toHaveText("");
            assert.equal(calls[endpoint], before[endpoint]! + 1);
            for (const key of Object.keys(before).filter(
              (key) => key !== endpoint,
            ))
              assert.equal(calls[key], before[key]);
          } finally {
            await current.close();
          }
        }
      },
    );
  }

  await check(
    "slow supplementary APIs do not block healthy panels; cold total outage and recovery stay explicit",
    async () => {
      const current = await page();
      const { promise: gate, resolve: release } = Promise.withResolvers<void>();
      let failingAll = false;
      try {
        await current.route("**/api/backend/**", async (route) => {
          if (failingAll)
            return route.fulfill({
              status: 503,
              json: { error: "synthetic complete outage" },
            });
          if (
            /\/(health|watchlist|ingest\/status)$/.test(
              new URL(route.request().url()).pathname,
            )
          )
            await gate;
          return route.continue();
        });
        await current.goto(`${frontendOrigin}/overview`);
        await expect(
          current
            .locator('[data-overview-panel="core"]')
            .getByText("3", { exact: true }),
        ).toBeVisible();
        await expect(
          current
            .locator('[data-overview-panel="kev"]')
            .getByRole("link")
            .first(),
        ).toBeVisible();
        await expect(
          current
            .locator('[data-overview-panel="watchlist"]')
            .getByRole("status"),
        ).toBeVisible();
        await expect(
          current.locator('[data-overview-panel="ingest"]').getByRole("status"),
        ).toBeVisible();
        release();
        await expect(
          current.getByRole("button", { name: "새로고침", exact: true }),
        ).toBeEnabled();
        failingAll = true;
        await current.reload();
        await expect(
          current.getByRole("heading", {
            name: "대시보드 데이터를 불러오지 못했습니다.",
            exact: true,
          }),
        ).toBeVisible();
        await expect(current.locator("[data-overview-panel]")).toHaveCount(0);
        failingAll = false;
        await current
          .getByRole("button", { name: "다시 시도", exact: true })
          .click();
        await expect(
          current
            .locator('[data-overview-panel="kev"]')
            .getByRole("link")
            .first(),
        ).toBeVisible();
        await expect(
          current.getByRole("heading", {
            name: "대시보드 데이터를 불러오지 못했습니다.",
            exact: true,
          }),
        ).toHaveCount(0);
      } finally {
        release();
        await current.close();
      }
    },
  );

  await check(
    "valid empty Feed and watchlist responses remain empty states, not failures",
    async () => {
      const current = await page();
      try {
        const feed = await api("feed", true);
        const watchlist = await api("watchlist", true);
        await current.setViewportSize({ width: 390, height: 900 });
        await current.route("**/api/backend/feed", (route) =>
          route.fulfill({ json: { ...feed, items: [] } }),
        );
        await current.route("**/api/backend/watchlist", (route) =>
          route.fulfill({ json: { ...watchlist, entries: [] } }),
        );
        await current.goto(`${frontendOrigin}/overview`);
        await expect(
          current.getByText("표시할 최근 취약점이 없습니다.", { exact: true }),
        ).toBeVisible();
        await expect(
          current
            .locator('[data-overview-panel="watchlist"]')
            .getByText("0", { exact: true }),
        ).toBeVisible();
        await expect(
          current.getByRole("button", { name: "새로고침", exact: true }),
        ).toBeEnabled();
        await expect(
          current.locator('[data-overview-panel="feed"]').getByRole("alert"),
        ).toHaveCount(0);
        await expect(
          current
            .locator('[data-overview-panel="watchlist"]')
            .getByRole("alert"),
        ).toHaveCount(0);
      } finally {
        await current.close();
      }
    },
  );

  await check(
    "ingest status exposes process-local unknown history without performing a sync",
    async () => {
      const status = await api("ingest/status", true);
      assert.equal(status.observation.scope, "process");
      assert.equal(status.observation.outcome, "unknown");
      assert.equal(status.observation.lastSuccessAt, null);
      assert.equal(status.observation.sources.length, 3);
      assert.ok(
        status.latest.databaseUpdatedAt,
        "Seeded records exist, but do not prove an observed sync",
      );
    },
  );

  for (const width of [1280, 390]) {
    await check(
      `collection cadence, source failures and legacy unknown state at ${width}px`,
      async () => {
        const current = await page();
        try {
          await current.setViewportSize({ width, height: 900 });
          const actual = await api("ingest/status", true);
          const lastSuccess = new Date(
            Date.now() - 9 * 3_600_000,
          ).toISOString();
          const snapshot = {
            ...actual,
            scheduler: {
              ...actual.scheduler,
              enabled: true,
              intervalMinutes: 1440,
            },
            observation: {
              scope: "process",
              observedSince: new Date(
                Date.now() - 10 * 3_600_000,
              ).toISOString(),
              outcome: "completed",
              lastStartedAt: lastSuccess,
              lastFinishedAt: lastSuccess,
              lastSuccessAt: lastSuccess,
              sources: ["nvd", "kev", "epss"].map((id) => ({
                id,
                outcome: "succeeded",
                lastAttemptAt: lastSuccess,
                lastFetchSuccessAt: lastSuccess,
                lastFailureAt: null as string | null,
                consecutiveFailures: 0,
              })),
            },
          };
          let response: unknown = snapshot;
          await current.route("**/api/backend/ingest/status", (route) =>
            route.fulfill({ json: response }),
          );
          await current.goto(`${frontendOrigin}/overview`);
          const panel = current.getByRole("region", {
            name: "수집 상태",
            exact: true,
          });
          await expect(
            panel.getByText("1분마다", { exact: true }),
          ).toBeVisible();
          await expect(
            panel.getByText("1440분마다", { exact: true }),
          ).toBeVisible();
          await expect(
            panel.getByText("최근 실행 완료", { exact: true }),
          ).toBeVisible();
          await expect(
            panel.getByText("수집 주기 확인 권장", { exact: true }),
          ).toHaveCount(0);
          await expect(
            current.getByText("REAL-TIME TELEMETRY", { exact: true }),
          ).toHaveCount(0);
          const lastSuccessValue = panel
            .getByText("마지막 전체 수집 성공", { exact: true })
            .locator("..")
            .locator("dd");
          await expect(lastSuccessValue).not.toHaveText("아직 확인되지 않음");

          snapshot.observation.outcome = "partial";
          snapshot.observation.lastStartedAt = new Date(
            Date.now() - 60_000,
          ).toISOString();
          snapshot.observation.lastFinishedAt = new Date().toISOString();
          for (const source of snapshot.observation.sources) {
            source.lastAttemptAt = snapshot.observation.lastStartedAt;
            if (source.id !== "epss")
              source.lastFetchSuccessAt = snapshot.observation.lastFinishedAt;
          }
          Object.assign(snapshot.observation.sources[2]!, {
            outcome: "failed",
            lastFailureAt: new Date().toISOString(),
            consecutiveFailures: 3,
          });
          await current.reload();
          await expect(
            panel.getByText("일부 소스 조회 실패", { exact: true }),
          ).toBeVisible();
          await expect(
            panel
              .getByText("최근 실행 종료", { exact: true })
              .locator("..")
              .locator("dd"),
          ).not.toHaveText(await lastSuccessValue.innerText());
          const epss = panel.getByRole("listitem").filter({
            has: current.getByRole("heading", { name: "EPSS", exact: true }),
          });
          await expect(
            epss.getByText("조회 실패", { exact: true }),
          ).toBeVisible();
          await expect(
            epss.getByText("연속 조회 실패", { exact: true }),
          ).toBeVisible();
          const screenshot = `${artifactStamp}-vuln-radar-ingest-${width}.png`;
          await panel.screenshot({
            path: join(root, "docs/verification/artifacts", screenshot),
          });
          screenshots[`ingest-${width}`] = screenshot;
          assert.ok(
            await panel.evaluate(
              (element) => element.scrollWidth <= element.clientWidth,
            ),
          );

          snapshot.scheduler.intervalMinutes = 1.5;
          await current.reload();
          await expect(
            panel.getByText("1.5분마다", { exact: true }),
          ).toBeVisible();

          response = Object.fromEntries(
            Object.entries(actual).filter(
              ([key]) => key !== "observation" && key !== "scheduler",
            ),
          );
          await current.reload();
          await expect(
            panel.getByText("실행 이력 미확인", { exact: true }),
          ).toBeVisible();
          await expect(lastSuccessValue).toHaveText("아직 확인되지 않음");
          await expect(
            panel.getByText("조회 이력 미확인", { exact: true }),
          ).toHaveCount(3);
          response = {
            ...(response as Record<string, unknown>),
            checkedAt: "invalid-date",
          };
          await current.reload();
          await expect(
            panel
              .getByText("상태 조회 시각", { exact: true })
              .locator("..")
              .locator("dd"),
          ).toHaveText("아직 확인되지 않음");
        } finally {
          await current.close();
        }
      },
    );
  }

  for (const width of [1280, 390]) {
    await check(
      `real API browser feed filters, labels and detail navigation at ${width}px`,
      async () => {
        const current = await page();
        try {
          await current.setViewportSize({ width, height: 900 });
          await current.goto(`${frontendOrigin}/feed`);
          await expect(
            current.getByText(ids.beta, { exact: true }),
          ).toBeVisible();
          const screenshot = `${artifactStamp}-vuln-radar-feed-${width}.png`;
          await current.screenshot({
            path: join(root, "docs/verification/artifacts", screenshot),
            fullPage: true,
          });
          screenshots[String(width)] = screenshot;
          for (const label of ["우선순위", "심각도", "KEV"])
            await expect(
              current.getByRole("group", { name: label, exact: true }),
            ).toBeVisible();
          await current.getByRole("textbox").fill("kev");
          await expect(
            current.getByText(ids.alpha, { exact: true }),
          ).toBeVisible();
          await expect(
            current.getByText(ids.beta, { exact: true }),
          ).toHaveCount(0);
          await expect(
            current.getByText(ids.gamma, { exact: true }),
          ).toHaveCount(0);
          await current.getByRole("textbox").fill("beta");
          await expect(
            current.getByText(ids.beta, { exact: true }),
          ).toBeVisible();
          await current.getByRole("textbox").fill("");
          const priority = current.getByRole("group", {
            name: "우선순위",
            exact: true,
          });
          await priority
            .getByRole("button", { name: "P0", exact: true })
            .focus();
          await current.keyboard.press("Space");
          await expect(
            priority.getByRole("button", { name: "P0", exact: true }),
          ).toHaveAttribute("aria-pressed", "true");
          await expect(
            current.getByText(ids.beta, { exact: true }),
          ).toHaveCount(0);
          const severity = current.getByRole("group", {
            name: "심각도",
            exact: true,
          });
          await severity
            .getByRole("button", { name: "HIGH", exact: true })
            .click();
          await expect(
            current.getByRole("heading", {
              name: "현재 조건에 맞는 취약점이 없습니다.",
              exact: true,
            }),
          ).toBeVisible();
          await severity
            .getByRole("button", { name: "전체", exact: true })
            .click();
          await priority
            .getByRole("button", { name: "전체", exact: true })
            .click();
          await current
            .getByRole("group", { name: "KEV", exact: true })
            .getByRole("button", { name: "KEV만", exact: true })
            .click();
          await expect(
            current.getByText(ids.beta, { exact: true }),
          ).toHaveCount(0);
          assert.ok(
            await current.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
          await current
            .getByRole("link", { name: "상세 정보", exact: true })
            .click();
          await expect(
            current.getByRole("heading", {
              name: "Integration alpha critical fixture",
              exact: true,
            }),
          ).toBeVisible();
          await current.reload();
          await expect(
            current.getByRole("heading", {
              name: "Integration alpha critical fixture",
              exact: true,
            }),
          ).toBeVisible();
        } finally {
          await current.close();
        }
      },
    );
  }
  await check(
    "overview counts all 43 database rows while feed stays limited to 25; browser refresh uses aggregates",
    async () => {
      assert.ok(prisma);
      const extraIds = Array.from(
        { length: 40 },
        (_, index) => `CVE-2098-${String(index).padStart(5, "0")}`,
      );
      const current = await page();
      try {
        await prisma.vulnerability.createMany({
          data: extraIds.map((cveId, index) => ({
            cveId,
            title: "Synthetic overview count fixture",
            description: "Isolated test data, not a real vulnerability.",
            priority:
              index < 30
                ? ("P0" as const)
                : index < 35
                  ? ("P1" as const)
                  : index < 38
                    ? ("P2" as const)
                    : ("P3" as const),
            isKev: index < 35,
            publishedAt: now,
            lastModifiedAt: now,
          })),
        });
        await prisma.advisory.create({
          data: {
            vulnerabilityCveId: ids.alpha,
            source: "cisa-kev",
            externalId: "overview-count-duplicate-advisory",
          },
        });
        const feed = await api("feed", true);
        assert.equal(feed.items.length, 25);
        assert.ok(
          feed.items.every(
            (item: { priority: string }) => item.priority === "P0",
          ),
        );
        const overview = await api("overview", true);
        await check(
          "full DB feed search, literal query and stable server pages beyond legacy 25",
          async () => {
            const first = await api("feed/search?page=1", true);
            const second = await api("feed/search?page=2", true);
            assert.equal(first.pagination.total, 43);
            assert.equal(first.items.length, 25);
            assert.equal(second.items.length, 18);
            assert.equal(second.pagination.totalPages, 2);
            const seen = new Set(
              first.items.map((item: { cveId: string }) => item.cveId),
            );
            assert.ok(
              second.items.every(
                (item: { cveId: string }) => !seen.has(item.cveId),
              ),
            );
            await check(
              "Feed page request failure keeps results and restores focus after keyboard retry",
              async () => {
                const recovery = await page();
                let pageTwoRequests = 0;
                try {
                  await recovery.route(
                    (url) =>
                      url.pathname === "/api/backend/feed/search" &&
                      url.searchParams.get("page") === "2",
                    async (route) => {
                      pageTwoRequests++;
                      if (pageTwoRequests <= 2) {
                        await route.fulfill({
                          status: 503,
                          json: { message: "Synthetic page request failure" },
                        });
                        return;
                      }
                      await route.continue();
                    },
                  );
                  await recovery.goto(frontendOrigin + "/feed");
                  const pages = recovery.getByRole("navigation", {
                    name: "검색 결과 페이지",
                  });
                  const next = pages.getByRole("button", {
                    name: "다음",
                    exact: true,
                  });
                  const firstItem = recovery.getByText(first.items[0].cveId, {
                    exact: true,
                  });
                  await expect(firstItem).toBeVisible();
                  const firstPageUrl = recovery.url();
                  await next.focus();
                  await recovery.keyboard.press("Enter");
                  const retry = recovery.getByRole("button", {
                    name: "다시 시도",
                    exact: true,
                  });
                  await expect(retry).toBeVisible({ timeout: 10_000 });
                  await expect(firstItem).toBeVisible();
                  await expect(pages).toContainText("1 / 2");
                  await expect(recovery).toHaveURL(firstPageUrl);
                  await expect(next).toBeFocused();
                  assert.equal(pageTwoRequests, 2);

                  await recovery.keyboard.press("Tab");
                  await expect(retry).toBeFocused();
                  await recovery.keyboard.press("Enter");
                  await expect(pages).toContainText("2 / 2");
                  await expect(recovery).toHaveURL(/page=2/);
                  await expect(
                    recovery.getByText(second.items[0].cveId, { exact: true }),
                  ).toBeVisible();
                  await expect(next).toBeFocused();
                  await expect(next).toBeDisabled();
                  await expect(retry).toHaveCount(0);
                  assert.equal(pageTwoRequests, 3);
                } finally {
                  await recovery.close();
                }
              },
            );
            await check(
              "Feed background refresh does not cancel a pending keyboard retry",
              async () => {
                const recovery = await page();
                const requests: number[] = [];
                const { promise: holdRetry, resolve: releaseRetry } =
                  Promise.withResolvers<void>();
                let retryStarted = false;
                let retryAborted = false;
                const third = {
                  ...second,
                  items: first.items.slice(0, 1),
                  pagination: {
                    ...second.pagination,
                    page: 3,
                    total: 51,
                    totalPages: 3,
                  },
                };
                try {
                  await recovery.clock.install();
                  recovery.on("requestfailed", (request) => {
                    const url = new URL(request.url());
                    if (
                      retryStarted &&
                      url.pathname === "/api/backend/feed/search" &&
                      url.searchParams.get("page") === "3"
                    )
                      retryAborted = true;
                  });
                  await recovery.route(
                    "**/api/backend/feed/search?*",
                    async (route) => {
                      const number = Number(
                        new URL(route.request().url()).searchParams.get("page"),
                      );
                      requests.push(number);
                      if (number === 2 && requests.length === 1) {
                        await route.fulfill({
                          json: {
                            ...second,
                            pagination: {
                              ...second.pagination,
                              total: 51,
                              totalPages: 3,
                            },
                          },
                        });
                      } else if (number === 3) {
                        const attempts = requests.filter(
                          (page) => page === 3,
                        ).length;
                        if (attempts <= 2) {
                          await route.fulfill({
                            status: 503,
                            json: { message: "Synthetic page request failure" },
                          });
                        } else {
                          retryStarted = true;
                          await holdRetry;
                          await route.fulfill({ json: third });
                        }
                      } else {
                        // A refresh of the current page would now clamp back to page 1.
                        await route.fulfill({
                          json: {
                            ...first,
                            pagination: {
                              ...first.pagination,
                              total: 25,
                              totalPages: 1,
                            },
                          },
                        });
                      }
                    },
                  );
                  await recovery.goto(frontendOrigin + "/feed?page=2");
                  const pages = recovery.getByRole("navigation", {
                    name: "검색 결과 페이지",
                  });
                  const next = pages.getByRole("button", {
                    name: "다음",
                    exact: true,
                  });
                  const retry = recovery.getByRole("button", {
                    name: "다시 시도",
                    exact: true,
                  });
                  const currentItem = recovery.getByText(
                    second.items[0].cveId,
                    { exact: true },
                  );
                  await expect(currentItem).toBeVisible();
                  await next.focus();
                  await recovery.keyboard.press("Enter");
                  await expect(retry).toBeVisible({ timeout: 10_000 });
                  await recovery.keyboard.press("Tab");
                  await expect(retry).toBeFocused();
                  // Cross the polling deadline without crossing the API timeout.
                  await recovery.clock.fastForward(54_000);
                  await recovery.keyboard.press("Enter");
                  await expect.poll(() => retryStarted).toBe(true);
                  await expect(retry).toHaveAttribute("aria-disabled", "true");
                  await recovery.clock.fastForward(6_000);
                  assert.deepEqual(requests, [2, 3, 3, 3]);
                  assert.equal(retryAborted, false);
                  await expect(recovery).toHaveURL(/page=2/);
                  await expect(currentItem).toBeVisible();
                  await expect(retry).toBeFocused();

                  releaseRetry();
                  await expect(recovery).toHaveURL(/page=3/);
                  await expect(pages).toContainText("3 / 3");
                  await expect(
                    recovery.getByText(third.items[0].cveId, { exact: true }),
                  ).toBeVisible();
                  await expect(next).toBeFocused();
                  await expect(retry).toHaveCount(0);
                  await recovery.clock.fastForward(60_000);
                  await expect.poll(() => requests).toEqual([2, 3, 3, 3, 3]);
                  await expect(pages).toContainText("3 / 3");
                } finally {
                  releaseRetry();
                  await recovery.close();
                }
              },
            );
            const outside = await api("feed/search?q=" + ids.beta, true);
            assert.equal(outside.pagination.total, 1);
            assert.equal(outside.items[0].cveId, ids.beta);
            const empty = await api(
              "feed/search?q=nonexistent-synthetic-needle",
              true,
            );
            assert.equal(empty.pagination.total, 0);
            assert.equal(empty.dataSource.kind, "database");
            assert.deepEqual(empty.items, []);
            await prisma!.vulnerability.update({
              where: { cveId: extraIds[0] },
              data: { title: "Literal 100%_marker" },
            });
            for (const literal of ["%", "_", "%_"]) {
              const result = await api(
                "feed/search?q=" + encodeURIComponent(literal),
                true,
              );
              assert.equal(result.pagination.total, 1);
              assert.equal(result.items[0].cveId, extraIds[0]);
            }
            for (const width of [1280, 390]) {
              await current.setViewportSize({ width, height: 900 });
              await current.goto(frontendOrigin + "/feed?page=2");
              const pages = current.getByRole("navigation", {
                name: "검색 결과 페이지",
              });
              await expect(pages.getByText("2 / 2")).toBeVisible();
              await expect(
                pages.getByRole("button", { name: "다음", exact: true }),
              ).toBeDisabled();
              await pages
                .getByRole("button", { name: "이전", exact: true })
                .click();
              await expect(pages.getByText("1 / 2")).toBeVisible();
              await current.getByRole("textbox").fill(ids.beta);
              await expect(
                current.getByText(ids.beta, { exact: true }),
              ).toBeVisible();
              await expect(current).toHaveURL(/page=1/);
              await current.reload();
              await expect(current.getByRole("textbox")).toHaveValue(ids.beta);
              await expect(
                current.getByText(ids.beta, { exact: true }),
              ).toBeVisible();
              await current.goBack();
              await expect(pages.getByText("2 / 2")).toBeVisible();
              assert.ok(
                await current.evaluate(
                  () => document.documentElement.scrollWidth <= innerWidth,
                ),
              );
            }
          },
        );
        const counts = Object.fromEntries(
          overview.cards.map((card: { id: string; value: number }) => [
            card.id,
            card.value,
          ]),
        );
        assert.deepEqual(counts, {
          "p0-open": 31,
          "p1-open": 6,
          "kev-new": 36,
          "total-vulnerabilities": 43,
        });
        assert.equal(overview.dataSource.reason, "live_read_model");
        for (const width of [1280, 390]) {
          await current.setViewportSize({ width, height: 900 });
          await current.goto(`${frontendOrigin}/overview`);
          await expect(current.getByText("43", { exact: true })).toHaveCount(2);
          await expect(current.getByText("31", { exact: true })).toBeVisible();
          await expect(
            current.getByText(
              "KEV 매치 36건과 우선 점검 P1 6건을 함께 추적합니다.",
              { exact: true },
            ),
          ).toBeVisible();
          await expect(
            current.getByText(
              "전체 저장 데이터 기준 집계입니다. 최근 취약점은 피드에서 별도로 확인합니다.",
              { exact: true },
            ),
          ).toBeVisible();
        }
        await prisma.vulnerability.update({
          where: { cveId: extraIds[0] },
          data: { priority: "P1" },
        });
        const refreshed = current.waitForResponse(
          (response) =>
            response.url().endsWith("/api/backend/overview") &&
            response.status() === 200,
        );
        await current
          .getByRole("button", { name: "새로고침", exact: true })
          .click();
        await refreshed;
        await expect(current.getByText("30", { exact: true })).toBeVisible();
        await expect(
          current.getByText(
            "KEV 매치 36건과 우선 점검 P1 7건을 함께 추적합니다.",
            { exact: true },
          ),
        ).toBeVisible();
        fixtureSummary = {
          initial: fixtureSummary,
          aggregateRegression: {
            databaseRows: 43,
            feedRows: feed.items.length,
            limitedFeedCounts: {
              p0: feed.items.filter(
                (item: { priority: string }) => item.priority === "P0",
              ).length,
              p1: feed.items.filter(
                (item: { priority: string }) => item.priority === "P1",
              ).length,
              kev: feed.items.filter((item: { isKev: boolean }) => item.isKev)
                .length,
            },
            counts,
            duplicateKevAdvisory: true,
            refreshedP0: 30,
            refreshedP1: 7,
          },
        };
      } finally {
        await current.close();
        await prisma.advisory.deleteMany({
          where: { externalId: "overview-count-duplicate-advisory" },
        });
        await prisma.vulnerability.deleteMany({
          where: { cveId: { in: extraIds } },
        });
      }
    },
  );
  await check(
    "KEV rows use their own nullable EPSS outside the limited feed and show priority instead of workflow status",
    async () => {
      assert.ok(prisma);
      const fillerIds = Array.from(
        { length: 26 },
        (_, index) => `CVE-2097-${10000 + index}`,
      );
      const evidenceIds = [
        "CVE-2097-20000",
        "CVE-2097-20001",
        "CVE-2097-20002",
      ];
      const current = await page();
      try {
        await prisma.vulnerability.createMany({
          data: fillerIds.map((cveId) => ({
            cveId,
            title: "Synthetic non-KEV filler",
            description: "Isolated fixture",
            priority: "P0",
            publishedAt: now,
            lastModifiedAt: now,
          })),
        });
        for (const [index, epssScore] of [0, null, 0.125].entries()) {
          await prisma.vulnerability.create({
            data: {
              cveId: evidenceIds[index]!,
              title: `Synthetic KEV evidence ${index}`,
              description: "Isolated fixture",
              priority: "P1",
              isKev: true,
              epssScore,
              publishedAt: now,
              lastModifiedAt: now,
              advisories: {
                create: {
                  source: "cisa-kev",
                  externalId: `synthetic-kev-evidence-${index}`,
                  publishedAt: new Date(now.getTime() + 1000 + index),
                },
              },
            },
          });
        }
        await prisma.advisory.create({
          data: {
            vulnerabilityCveId: evidenceIds[0]!,
            source: "cisa-kev",
            externalId: "synthetic-kev-evidence-duplicate",
            publishedAt: new Date(now.getTime() + 2000),
          },
        });
        const feed = await api("feed", true);
        assert.equal(feed.items.length, 25);
        assert.ok(
          feed.items.every(
            (item: { cveId: string }) => !evidenceIds.includes(item.cveId),
          ),
        );
        const kev = await api("kev", true);
        const scores = evidenceIds.map(
          (cveId) =>
            kev.items.find((item: { cveId: string }) => item.cveId === cveId)
              ?.epssScore,
        );
        assert.deepEqual(scores, [0, null, 0.125]);
        for (const width of [1280, 390]) {
          await current.setViewportSize({ width, height: 900 });
          await current.goto(`${frontendOrigin}/overview`);
          const table = current.getByRole("table");
          await expect(
            table.getByRole("columnheader", { name: "우선순위", exact: true }),
          ).toBeVisible();
          const row = (cveId: string) =>
            table.getByRole("row").filter({ hasText: cveId });
          await expect(row(evidenceIds[0]!)).toHaveCount(1);
          await expect(
            row(evidenceIds[0]!).getByRole("cell").nth(2),
          ).toHaveText("0");
          await expect(row(evidenceIds[0]!).getByRole("meter")).toHaveAttribute(
            "aria-valuenow",
            "0",
          );
          await expect(
            row(evidenceIds[0]!).getByRole("meter").locator("span"),
          ).toHaveAttribute("style", "width: 0%;");
          await expect(
            row(evidenceIds[1]!).getByRole("cell").nth(2),
          ).toHaveText("미확인");
          await expect(row(evidenceIds[1]!).getByRole("meter")).toHaveCount(0);
          await expect(
            row(evidenceIds[2]!).getByRole("cell").nth(2),
          ).toHaveText("0.125");
          await expect(
            row(evidenceIds[2]!).getByRole("cell").nth(3),
          ).toHaveText("P1");
          await expect(table).not.toContainText(
            /Investigating|Monitoring|Escalated|Queued/,
          );
          const screenshot = `${artifactStamp}-vuln-radar-kev-${width}.png`;
          await current.screenshot({
            path: join(root, "docs/verification/artifacts", screenshot),
            fullPage: true,
          });
          screenshots[`kev-${width}`] = screenshot;
        }
        await current.route("**/api/backend/kev", (route) =>
          route.fulfill({
            json: {
              ...kev,
              items: kev.items.map((item: Record<string, unknown>) => {
                const { epssScore: _score, ...legacy } = item;
                return legacy;
              }),
            },
          }),
        );
        await current.reload();
        await expect(
          current
            .getByRole("table")
            .getByRole("row")
            .filter({ hasText: ids.alpha })
            .getByRole("cell")
            .nth(2),
        ).toHaveText("미확인");
        await expect(current.getByRole("meter")).toHaveCount(0);
        await current.unroute("**/api/backend/kev");
        await current.route("**/api/backend/kev", (route) =>
          route.fulfill({
            json: { ...kev, items: [{ ...kev.items[0], epssScore: 2 }] },
          }),
        );
        await current.reload();
        await expect(
          current.getByText("KEV 목록을 확인하지 못했습니다.", { exact: true }),
        ).toBeVisible();
        await expect(current.getByRole("meter")).toHaveCount(0);
        await current.unroute("**/api/backend/kev");
        await current.route("**/api/backend/kev", (route) =>
          route.fulfill({
            status: 503,
            json: { error: "synthetic KEV failure" },
          }),
        );
        await current.reload();
        await expect(
          current.getByText("KEV 목록을 확인하지 못했습니다.", { exact: true }),
        ).toBeVisible();
        await expect(current.getByRole("table").getByRole("link")).toHaveCount(
          0,
        );
        fixtureSummary = {
          statistics: fixtureSummary,
          kevEvidence: {
            outsideFeed: true,
            scores,
            duplicateAdvisoryRowsDeduplicated: true,
            legacyUnknown: true,
            outOfRangeRejected: true,
            failureNotReplacedWithFeed: true,
          },
        };
      } finally {
        await current.close();
        await prisma.vulnerability.deleteMany({
          where: { cveId: { in: [...fillerIds, ...evidenceIds] } },
        });
      }
    },
  );
  await check(
    "backend shutdown preserves browser cache through scheduled refresh failure",
    async () => {
      outagePage = await page();
      await outagePage.clock.install();
      await outagePage.goto(`${frontendOrigin}/feed`);
      await expect(
        outagePage.getByText(ids.alpha, { exact: true }),
      ).toBeVisible();
      await outagePage.getByRole("textbox").fill("integration");
      const searched = outagePage.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/backend/feed/search" &&
          new URL(response.url()).searchParams.get("q") === "integration" &&
          response.status() === 200,
      );
      await outagePage.clock.runFor(350);
      await searched;
      await expect(
        outagePage.getByText(ids.alpha, { exact: true }),
      ).toBeVisible();
      let failures = 0;
      outagePage.on("response", (response) => {
        if (
          new URL(response.url()).pathname === "/api/backend/feed/search" &&
          response.status() >= 500
        )
          failures++;
      });
      await stop(backend);
      const deploymentFailure = await deploymentResponse("feed");
      assert.equal(deploymentFailure.status, 502);
      assert.equal(deploymentFailure.json.status, "error");
      await outagePage.clock.runFor(60_100);
      await expect.poll(() => failures).toBe(1);
      await outagePage.clock.runFor(2_000);
      await expect.poll(() => failures).toBe(2);
      await expect(
        outagePage.getByRole("status").filter({ hasText: warning }),
      ).toHaveText(warning);
      await expect(
        outagePage.getByText(ids.alpha, { exact: true }),
      ).toBeVisible();
      await expect(outagePage.getByRole("textbox")).toHaveValue("integration");
      await expect(
        outagePage.getByRole("heading", { name: fullError, exact: true }),
      ).toHaveCount(0);
    },
  );
  await check(
    "first request during a real backend outage renders full error without cache",
    async () => {
      const current = await page();
      try {
        await current.goto(`${frontendOrigin}/feed`);
        await expect(
          current.getByRole("heading", { name: fullError, exact: true }),
        ).toBeVisible();
        await expect(current.getByRole("textbox")).toHaveCount(0);
      } finally {
        await current.close();
      }
    },
  );
  await check(
    "restarted Nest server rereads changed DB record and browser retry recovers",
    async () => {
      assert.ok(prisma && outagePage);
      await prisma.vulnerability.update({
        where: { cveId: ids.alpha },
        data: { title: "Integration alpha recovered fixture" },
      });
      await startBackend(true);
      await outagePage
        .getByRole("button", { name: "다시 시도", exact: true })
        .click();
      await expect(
        outagePage.getByRole("heading", {
          name: "Integration alpha recovered fixture",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        outagePage.getByRole("status").filter({ hasText: warning }),
      ).toHaveCount(0);
      await expect(outagePage.getByRole("textbox")).toHaveValue("integration");
      await outagePage.close();
      outagePage = undefined;
    },
  );
  await check(
    "connected empty Postgres returns real zero overview statistics without mock substitution",
    async () => {
      assert.ok(prisma);
      await prisma.vulnerability.deleteMany();
      const overview = await api("overview", true);
      assert.equal(overview.dataSource.kind, "database");
      assert.equal(overview.dataSource.reason, "live_read_model");
      assert.equal(overview.cards.length, 4);
      assert.ok(
        overview.cards.every((card: { value: number }) => card.value === 0),
      );
      const kev = await api("kev", true);
      assert.equal(kev.dataSource.kind, "database");
      assert.deepEqual(kev.items, []);
      const current = await page();
      try {
        await current.goto(`${frontendOrigin}/overview`);
        await expect(
          current.getByText("표시할 KEV 항목이 없습니다.", { exact: true }),
        ).toBeVisible();
        await expect(
          current
            .locator('[data-overview-panel="core"]')
            .getByText("0", { exact: true }),
        ).toHaveCount(2);
        await expect(
          current.locator('[data-overview-panel="feed"]').getByRole("alert"),
        ).toHaveCount(0);
        await expect(current.getByRole("table").getByRole("link")).toHaveCount(
          0,
        );
      } finally {
        await current.close();
      }
    },
  );
  await check(
    "legacy no-database fallback stays explicit while full search refuses fabricated results",
    async () => {
      await stop(backend);
      await startBackend(false);
      const feed = await api("feed", true);
      assert.equal(feed.dataSource.kind, "mock");
      assert.equal(feed.dataSource.reason, "database_unavailable");
      assert.ok(
        feed.items.every(
          (item: { reliability: { level: string } }) =>
            item.reliability.level === "unknown",
        ),
      );
      const current = await page();
      try {
        await current.goto(`${frontendOrigin}/feed`);
        await expect(
          current.getByRole("heading", { name: fullError, exact: true }),
        ).toBeVisible();
        await expect(current.getByText("MOCK", { exact: true })).toHaveCount(0);
        await expect(
          current.getByText(feed.items[0].cveId, { exact: true }),
        ).toHaveCount(0);
      } finally {
        await current.close();
      }
    },
  );
  await check("browser requests never carry the server API token", async () => {
    assert.equal(browserCredentialLeaks, 0);
  });
  await check(
    "all browser flows complete without uncaught page errors",
    async () => {
      assert.deepEqual(browserErrors, []);
    },
  );
}

const baseSha = command("git", ["rev-parse", "HEAD"]);
const workingTreeDirty = command("git", ["status", "--porcelain"]) !== "";

const interrupt = () => {
  interrupted = true;
  void browser?.close().catch(() => {});
};
process.once("SIGINT", interrupt);
process.once("SIGTERM", interrupt);
try {
  await main();
} catch (error) {
  fatal = redact(error instanceof Error ? error.message : String(error));
  console.error(`[FAIL] ${fatal}`);
  console.error(logs.slice(-8).join("").slice(-4_000));
  process.exitCode = 1;
} finally {
  const outcome = await finishVerification({
    fatal,
    redact,
    actions: {
      browserClosed: () => browser?.close(),
      backendStopped: () => stop(backend),
      frontendStopped: () => stop(frontend),
      databaseDisconnected: () => prisma?.$disconnect(),
      databaseRemoved: () => {
        if (!dockerCreated) return;
        assert.equal(
          command("docker", [
            "inspect",
            "--format",
            '{{index .Config.Labels "heap-forge.verification"}}',
            container,
          ]),
          runId,
        );
        command("docker", ["rm", "--force", "--volumes", container]);
      },
      temporaryFilesRemoved: async () => {
        if (temp) await rm(temp, { recursive: true, force: true });
      },
    },
    report: async (cleanupResult) => {
      const runnerSha256 = createHash("sha256")
        .update(await readFile(fileURLToPath(import.meta.url)))
        .digest("hex");
      const cleanupRunnerSha256 = createHash("sha256")
        .update(
          await readFile(
            new URL("./verification-cleanup.mts", import.meta.url),
          ),
        )
        .digest("hex");
      const report = {
        startedAt,
        finishedAt: new Date().toISOString(),
        baseSha,
        workingTreeDirty,
        runnerSha256,
        cleanupRunnerSha256,
        node: process.version,
        databaseImage: image,
        browser: browserVersion,
        endpoints: { backend: backendOrigin, frontend: frontendOrigin },
        scope:
          "isolated PostgreSQL fixtures + compiled Nest + production Vite preview + local deployment proxy handler invocation; no upstream ingestion or deployment",
        results,
        fixtureSummary,
        screenshots,
        ...cleanupResult,
      };
      const json = await format(JSON.stringify(report), {
        ...(await resolveConfig(artifacts)),
        filepath: artifacts,
      });
      assert.ok(
        !privateValues.some((secret) => json.includes(secret)),
        "Do not persist verification credentials",
      );
      await mkdir(join(root, "docs/verification/artifacts"), {
        recursive: true,
      });
      await writeFile(artifacts, json, { flag: "wx" });
      console.log(`Evidence: ${artifacts}`);
    },
  });
  for (const error of outcome.cleanupErrors)
    console.error(`[CLEANUP FAIL] ${error.step}: ${error.message}`);
  if (outcome.reportError !== undefined)
    console.error(`[REPORT FAIL] ${outcome.reportError}`);
  if (outcome.failed) process.exitCode = 1;
}
