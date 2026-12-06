import assert from "node:assert/strict";
import test from "node:test";
import { execFile } from "node:child_process";
import fs, {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { createServer as createHttpServer } from "node:http";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import TimingReporter from "../apps/docs/scripts/e2e-timing-reporter.ts";
import {
  acquireBenchmarkLease,
  benchmarkLeaseFile,
  apiCategory,
  assertComparable,
  assertInventoryReports,
  assertShardCoverage,
  assertUnusedLoopbackPort,
  finalAttempts,
  opaqueId,
  phaseFromTitle,
  record,
  type Inventory,
  type TimingReport,
} from "../apps/docs/scripts/e2e-performance.ts";

const inventory: Inventory[] = ["one", "two", "three"].map((value) => ({
  id: opaqueId(value),
  file: "sample.spec.ts",
  project: "chromium-desktop",
}));
function report(items = inventory): TimingReport {
  return {
    version: 1,
    mode: "run",
    workers: 2,
    shard: null,
    runnerDurationMs: 30,
    status: "passed",
    globalErrors: 0,
    inventory: items,
    attempts: items.map((item) => ({
      id: item.id,
      retry: 0,
      status: "passed",
      expectedStatus: "passed",
      durationMs: 10,
      workerIndex: 0,
      phases: {},
      api: {},
    })),
  };
}

test("timing only retains allowlisted phase and API categories", () => {
  assert.equal(phaseFromTitle("perf:fonts"), "fonts");
  assert.equal(phaseFromTitle("perf:secret-token"), undefined);
  for (const title of [
    'page.goto("https://example.invalid/?token=secret")',
    "page.evaluate(secret)",
    'locator.fill("private input")',
    'apiRequestContext.get("https://example.invalid/private")',
  ])
    assert.ok(
      !apiCategory(title).includes("secret") &&
        !apiCategory(title).includes("private"),
    );
  assert.equal(apiCategory('page.goto("/ko")'), "navigation");
  assert.equal(
    apiCategory('Navigate to "/ko", waiting until "load"'),
    "navigation",
  );
  assert.equal(
    apiCategory('locator.fill("page.screenshot secret.evaluate")'),
    "other",
  );
  assert.equal(apiCategory('GET "/api/private"'), "request");
  assert.equal(opaqueId("private title").length, 64);
});

test("measurements count operations without claiming summed time is wall time", () => {
  const totals = {};
  record(totals, "fonts", 12);
  record(totals, "fonts", 8);
  assert.deepEqual(totals, { fonts: { count: 2, totalMs: 20, maxMs: 12 } });
  for (const duration of [-1, Infinity, NaN])
    assert.throws(() => record(totals, "fonts", duration));
});

test("shards preserve every ID once, including skip candidates", () => {
  const list = { ...report(), mode: "list" as const, attempts: [] };
  assertInventoryReports(list, [list]);
  assert.throws(
    () => assertInventoryReports({ ...list, status: "failed" }, [list]),
    /Invalid/,
  );
  assert.throws(
    () => assertInventoryReports(list, [{ ...list, globalErrors: 1 }]),
    /Invalid/,
  );
  assert.throws(() => assertInventoryReports(list, [report()]), /Invalid/);
  assertShardCoverage(inventory, [inventory.slice(0, 1), inventory.slice(1)]);
  assert.throws(
    () => assertShardCoverage(inventory, [inventory.slice(1)]),
    /Missing/,
  );
  assert.throws(
    () => assertShardCoverage(inventory, [inventory, inventory]),
    /Duplicate/,
  );
  assert.throws(() => assertShardCoverage([], []), /Empty/);
  assert.throws(() => assertShardCoverage(inventory, [[], inventory]), /Empty/);
  assert.throws(
    () =>
      assertShardCoverage(inventory, [[{ ...inventory[0]!, id: "unknown" }]]),
    /Unexpected/,
  );
  assert.throws(
    () =>
      assertShardCoverage(inventory, [
        inventory.map((item) => ({ ...item, project: "other" })),
      ]),
    /identity/,
  );
});

test("comparison rejects hidden retries, failures, missing results and changed skips", () => {
  assertComparable(report(), [
    report(inventory.slice(0, 1)),
    report(inventory.slice(1)),
  ]);
  const skipped = report();
  skipped.attempts[0]!.status = "skipped";
  assert.throws(() => assertComparable(report(), [skipped]), /skip/);
  for (const status of ["failed", "timedOut", "interrupted"]) {
    const failed = report();
    failed.status = status;
    assert.throws(() => finalAttempts(failed), /Unsuccessful/);
  }
  const retried = report();
  retried.attempts[0]!.retry = 1;
  assert.throws(() => finalAttempts(retried), /Retry/);
  const failedAttempt = report();
  failedAttempt.attempts[0]!.status = "failed";
  assert.throws(() => finalAttempts(failedAttempt), /Failed/);
  const duplicate = report();
  duplicate.attempts.push(duplicate.attempts[0]!);
  assert.throws(() => finalAttempts(duplicate), /duplicate/);
  const incomplete = report();
  incomplete.attempts.pop();
  assert.throws(() => finalAttempts(incomplete), /Incomplete/);
  const error = report();
  error.globalErrors = 1;
  assert.throws(() => finalAttempts(error), /Unsuccessful/);
});

test("execution samples reject empty and skip-only runs but retain mixed results", () => {
  const skipped = report();
  for (const attempt of skipped.attempts) attempt.status = "skipped";
  assert.throws(() => finalAttempts(skipped), /No executed passing tests/);
  assert.throws(() => finalAttempts(report([])), /No executed passing tests/);
  assert.throws(() => assertComparable(skipped, [skipped]), /No executed/);
  const mixed = report();
  mixed.attempts[0]!.status = "skipped";
  assert.equal(finalAttempts(mixed).size, 3);
  assertComparable(mixed, [structuredClone(mixed)]);
});

test("expected failures remain failures for timing admission", () => {
  const value = report();
  value.attempts[0]!.status = "failed";
  value.attempts[0]!.expectedStatus = "failed";
  assert.throws(() => finalAttempts(value), /Failed or retried attempt/);
});

test("lease initialization failures close once and remove only the newly created lease", (context) => {
  const directory = mkdtempSync(
    join(tmpdir(), "docs-benchmark-write-failure-"),
  );
  const file = benchmarkLeaseFile(directory);
  const realClose = fs.closeSync;
  try {
    for (const fault of ["write", "close"] as const) {
      let closeCalls = 0;
      const write =
        fault === "write"
          ? context.mock.method(fs, "writeFileSync", () => {
              throw new Error("synthetic write failure");
            })
          : undefined;
      const close = context.mock.method(fs, "closeSync", (fd: number) => {
        closeCalls++;
        realClose(fd);
        if (fault === "close") throw new Error("synthetic post-close failure");
      });
      try {
        assert.throws(
          () => acquireBenchmarkLease(directory),
          /Cannot initialize benchmark lease/,
        );
        assert.equal(closeCalls, 1);
      } finally {
        write?.mock.restore();
        close.mock.restore();
      }
      assert.equal(existsSync(file), false);
      const release = acquireBenchmarkLease(directory);
      release();
    }
  } finally {
    rmSync(file, { force: true });
    rmSync(directory, { recursive: true, force: true });
  }
});

test("benchmark refuses an occupied loopback port before creating output", async () => {
  const server = createServer((socket) => socket.destroy());
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const directory = mkdtempSync(join(tmpdir(), "docs-benchmark-port-"));
  const output = join(directory, "not-created");
  const env = { ...process.env };
  delete env.CI;
  delete env.NODE_ENV;
  try {
    await assert.rejects(
      assertUnusedLoopbackPort(address.port),
      /already in use/,
    );
    await assert.rejects(
      promisify(execFile)(
        process.execPath,
        [
          fileURLToPath(
            new URL("../apps/docs/scripts/measure-e2e.ts", import.meta.url),
          ),
          "run",
          output,
          "--port",
          String(address.port),
        ],
        { env },
      ),
      (error: Error & { stderr?: string }) => {
        assert.match(
          error.stderr ?? "",
          new RegExp(`port ${address.port} is already in use`),
        );
        return true;
      },
    );
    assert.equal(existsSync(output), false);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    rmSync(directory, { recursive: true, force: true });
  }
  await assertUnusedLoopbackPort(address.port);
  const releaseAfterRejectedCommand = acquireBenchmarkLease(
    fileURLToPath(new URL("..", import.meta.url)),
  );
  releaseAfterRejectedCommand();
});

test("benchmark server ownership preserves ordinary development and CI contracts", async () => {
  const config = new URL("../apps/docs/playwright.config.ts", import.meta.url);
  const script = `const { default: config } = await import(process.env.DOCS_BENCH_CONFIG_URL); console.log(JSON.stringify({ reuse: config.webServer.reuseExistingServer, retries: config.retries, timeout: config.timeout, expectTimeout: config.expect.timeout, serverTimeout: config.webServer.timeout, url: config.webServer.url ?? null, readiness: config.webServer.wait?.stdout?.source ?? null }));`;
  for (const [owned, ci, production, reuse, retries] of [
    [false, false, false, true, 0],
    [true, false, false, false, 0],
    [false, true, false, false, 2],
    [true, true, false, false, 2],
    [false, false, true, false, 0],
  ] as const) {
    const env = { ...process.env };
    env.DOCS_BENCH_CONFIG_URL = config.href;
    env.DOCS_E2E_PORT = "3100";
    delete env.CI;
    delete env.NODE_ENV;
    delete env.DOCS_E2E_REQUIRE_OWN_SERVER;
    if (owned) env.DOCS_E2E_REQUIRE_OWN_SERVER = "1";
    if (ci) env.CI = "true";
    if (production) env.NODE_ENV = "production";
    const result = await promisify(execFile)(
      process.execPath,
      ["--input-type=module", "-e", script],
      { env },
    );
    assert.deepEqual(JSON.parse(result.stdout), {
      reuse,
      retries,
      timeout: 30_000,
      expectTimeout: 5_000,
      serverTimeout: 120_000,
      url: owned ? null : "http://127.0.0.1:3100",
      readiness: owned ? "Ready in \\d" : null,
    });
  }
  const driver = readFileSync(
    new URL("../apps/docs/scripts/measure-e2e.ts", import.meta.url),
    "utf8",
  );
  assert.match(
    driver,
    /\.\.\.process\.env,\s*DOCS_E2E_REQUIRE_OWN_SERVER: '1'/,
  );
});

test("checkout ownership rejects concurrent processes and releases on command failure", async () => {
  const directory = mkdtempSync(join(tmpdir(), "docs-benchmark-lease-"));
  const release = acquireBenchmarkLease(directory);
  const helper = new URL(
    "../apps/docs/scripts/e2e-performance.ts",
    import.meta.url,
  ).href;
  const script = `const { acquireBenchmarkLease } = await import(process.env.DOCS_BENCH_HELPER_URL); const release = acquireBenchmarkLease(process.env.DOCS_BENCH_CHECKOUT); release();`;
  const env = {
    ...process.env,
    DOCS_BENCH_HELPER_URL: helper,
    DOCS_BENCH_CHECKOUT: directory,
    TMPDIR: directory,
    TMP: directory,
    TEMP: directory,
    HOME: directory,
  };
  try {
    assert.throws(() => acquireBenchmarkLease(directory), /already owns/);
    await assert.rejects(
      promisify(execFile)(
        process.execPath,
        ["--input-type=module", "-e", script],
        { env },
      ),
      (error: Error & { stderr?: string }) => {
        assert.match(error.stderr ?? "", /already owns/);
        return true;
      },
    );
    release();
    release();
    await promisify(execFile)(
      process.execPath,
      ["--input-type=module", "-e", script],
      { env },
    );
  } finally {
    release();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a server appearing after both port checks cannot be reused by a benchmark", async () => {
  const server = createHttpServer((_request, response) =>
    response.end("synthetic"),
  );
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const directory = mkdtempSync(join(tmpdir(), "docs-benchmark-race-"));
  try {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    await assertUnusedLoopbackPort(address.port);
    await assertUnusedLoopbackPort(address.port);
    await new Promise<void>((resolve) =>
      server.listen(address.port, "127.0.0.1", resolve),
    );
    const require = createRequire(
      new URL("../apps/docs/package.json", import.meta.url),
    );
    const config = join(directory, "playwright.config.mjs");
    const marker = join(directory, "executed.txt");
    writeFileSync(
      config,
      `const { default: base } = await import(process.env.DOCS_BENCH_CONFIG_URL); export default { ...base, testDir: ".", testMatch: "synthetic.spec.cjs", webServer: { ...base.webServer, command: "node -e 'process.exit(84)'", ...(base.webServer.url ? { url: process.env.DOCS_BENCH_SERVER_URL } : {}) } };`,
    );
    writeFileSync(
      join(directory, "synthetic.spec.cjs"),
      `const { test } = require(process.env.DOCS_BENCH_TEST_RUNNER_PATH); test("synthetic server ownership control", () => require("node:fs").writeFileSync(process.env.DOCS_BENCH_MARKER_PATH, "executed"));`,
    );
    const env = { ...process.env };
    env.DOCS_BENCH_CONFIG_URL = new URL(
      "../apps/docs/playwright.config.ts",
      import.meta.url,
    ).href;
    env.DOCS_BENCH_SERVER_URL = `http://127.0.0.1:${address.port}`;
    env.DOCS_BENCH_TEST_RUNNER_PATH = require.resolve("@playwright/test");
    env.DOCS_BENCH_MARKER_PATH = marker;
    delete env.CI;
    delete env.NODE_ENV;
    env.DOCS_E2E_REQUIRE_OWN_SERVER = "1";
    const cli = join(
      dirname(require.resolve("@playwright/test/package.json")),
      "cli.js",
    );
    const args = [
      cli,
      "test",
      "--config",
      config,
      "--project=chromium-desktop",
      "--reporter=line",
    ];
    await assert.rejects(
      promisify(execFile)(process.execPath, args, { env }),
      (error: Error & { stdout?: string; stderr?: string }) => {
        assert.match(
          (error.stdout ?? "") + (error.stderr ?? ""),
          /Exit code: 84/,
        );
        return true;
      },
    );
    assert.equal(existsSync(marker), false);
    delete env.DOCS_E2E_REQUIRE_OWN_SERVER;
    await promisify(execFile)(process.execPath, args, { env });
    assert.equal(readFileSync(marker, "utf8"), "executed");
    assert.equal(server.listening, true);
  } finally {
    if (server.listening)
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    rmSync(directory, { recursive: true, force: true });
  }
});

test("reporter strips titles, URLs, errors, attachments and stdout from private output", async () => {
  const directory = mkdtempSync(join(tmpdir(), "docs-timing-unit-"));
  const previous = process.env.DOCS_E2E_TIMING_FILE;
  try {
    const file = join(directory, "timing.json");
    process.env.DOCS_E2E_TIMING_FILE = file;
    const reporter = new TimingReporter();
    const sample = {
      id: "private-title-and-token",
      expectedStatus: "passed",
      location: { file: "/synthetic/sample.spec.ts" },
      parent: { project: () => ({ name: "chromium-desktop" }) },
    };
    const result = {
      retry: 0,
      workerIndex: 0,
      duration: 30,
      status: "passed",
      stdout: ["private-token"],
      error: { message: "private-token" },
      attachments: [{ body: "private-response" }],
    };
    reporter.onBegin(
      { rootDir: "/synthetic", workers: 2, shard: null } as never,
      { allTests: () => [sample] } as never,
    );
    reporter.onTestBegin(sample as never, result as never);
    reporter.onStepEnd(
      sample as never,
      result as never,
      { category: "test.step", title: "perf:fonts", duration: 10 } as never,
    );
    reporter.onStepEnd(
      sample as never,
      result as never,
      {
        category: "pw:api",
        title: `page.goto("https://private.invalid?${new URLSearchParams({ token: "private-token" })}")`,
        duration: 5,
      } as never,
    );
    reporter.onTestEnd(sample as never, result as never);
    const failure = {
      ...result,
      status: "failed",
      annotations: [
        {
          type: "article-main-failure-v1",
          description: JSON.stringify({
            actualCount: 2,
            roleCount: 1,
            domCount: 2,
            pendingCount: 0,
            bodyCount: 1,
            bodyVisible: true,
          }),
        },
      ],
      errors: [
        {
          message: "expect(locator) private-token",
          location: { file: sample.location.file, line: 17, column: 2 },
        },
      ],
    };
    reporter.onTestBegin(sample as never, failure as never);
    reporter.onTestEnd(sample as never, failure as never);
    for (const description of [
      "unstructured-private-text",
      JSON.stringify({
        actualCount: 2,
        roleCount: 1,
        domCount: 2,
        pendingCount: 0,
        bodyCount: 1,
        bodyVisible: true,
        message: "private-response",
      }),
      "x".repeat(513),
    ]) {
      const invalid = {
        ...failure,
        errors: [],
        annotations: [{ type: "article-main-failure-v1", description }],
      };
      reporter.onTestBegin(sample as never, invalid as never);
      reporter.onTestEnd(sample as never, invalid as never);
    }
    for (const location of [
      { file: "/private/other.spec.ts", line: 18 },
      { file: sample.location.file, line: -1 },
      { file: sample.location.file, line: 1.5 },
      { file: sample.location.file, line: 1_000_001 },
    ]) {
      const invalid = {
        ...failure,
        errors: [{ message: "private-token", location }],
      };
      reporter.onTestBegin(sample as never, invalid as never);
      reporter.onTestEnd(sample as never, invalid as never);
    }
    await reporter.onEnd({ status: "passed", duration: 30 } as never);
    const bytes = readFileSync(file, "utf8");
    assert.ok(!/private|token|stdout|attachments|error\.message/.test(bytes));
    const report = JSON.parse(bytes) as TimingReport;
    assert.equal(report.attempts[0]!.failureMain, undefined);
    assert.equal(report.attempts[1]!.failureMain?.actualCount, 2);
    assert.ok(
      report.attempts.slice(2, 5).every((attempt) => !attempt.failureMain),
    );
    assert.equal(report.attempts[0]!.phases.fonts!.totalMs, 10);
    assert.equal(report.attempts[0]!.api.navigation!.totalMs, 5);
    assert.equal(report.attempts[1]!.failureKind, "assertion");
    assert.equal(report.attempts[1]!.failureLine, 17);
    assert.ok(
      report.attempts
        .slice(2)
        .every((attempt) => attempt.failureLine === undefined),
    );
    assert.equal(statSync(file).mode & 0o777, 0o600);
    assert.deepEqual(
      await reporter.onEnd({ status: "passed", duration: 30 } as never),
      { status: "failed" },
    );
    assert.throws(() => new TimingReporter(), /already exists/);
  } finally {
    if (previous === undefined) delete process.env.DOCS_E2E_TIMING_FILE;
    else process.env.DOCS_E2E_TIMING_FILE = previous;
    rmSync(directory, { recursive: true, force: true });
  }
});

test("timing reporter refuses relative and repository output destinations", () => {
  const previous = process.env.DOCS_E2E_TIMING_FILE;
  try {
    process.env.DOCS_E2E_TIMING_FILE = "relative.json";
    assert.throws(() => new TimingReporter(), /absolute private/);
    process.env.DOCS_E2E_TIMING_FILE = join(process.cwd(), "timing.json");
    assert.throws(() => new TimingReporter(), /outside the repository/);
  } finally {
    if (previous === undefined) delete process.env.DOCS_E2E_TIMING_FILE;
    else process.env.DOCS_E2E_TIMING_FILE = previous;
  }
});
