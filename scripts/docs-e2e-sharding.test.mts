import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { opaqueId } from "../apps/docs/scripts/e2e-performance.ts";
import {
  parsePublicSample,
  redactInventory,
  sampleIds,
  summarizeSamples,
  checkoutRevisionArguments,
  benchmarkMemoryLimitBytes,
  readBenchmarkMemory,
  type PublicSample,
} from "../apps/docs/scripts/e2e-sharding-contract.ts";

const sha = "a".repeat(40);
function fixtures(): PublicSample[] {
  const full = ["first", "second", "third"].map((name) => ({
    id: opaqueId(name),
    file: opaqueId("synthetic.spec.ts"),
    project: "chromium-desktop" as const,
  }));
  return sampleIds.map((id) => {
    const selected = id.endsWith("baseline")
      ? full
      : id.endsWith("1")
        ? full.slice(0, 1)
        : full.slice(1);
    return {
      version: 2,
      id,
      sourceSha: sha,
      runner: opaqueId(id),
      node: "v24.22.1",
      playwright: "1.62.1",
      cpuCount: 4,
      ...readBenchmarkMemory(16 * 1024 ** 3, benchmarkMemoryLimitBytes),
      contract: {
        workers: 2,
        retries: 2,
        timeout: 30000,
        expectTimeout: 5000,
        serverTimeout: 120000,
        fullyParallel: true,
        trace: "on-first-retry",
      },
      full,
      selected,
      attempts: selected.map((entry) => ({
        id: entry.id,
        retry: 0,
        status: entry.id === full[2]!.id ? "skipped" : "passed",
        expectedStatus: "passed",
        durationMs: 100,
        workerIndex: 0,
        failureKind: "none",
      })),
      status: "passed",
      globalErrors: 0,
      commandMs: id.endsWith("baseline") ? 1000 : id.endsWith("1") ? 600 : 400,
      runnerMs: 900,
      eligible: true,
    };
  });
}

test("three independent rounds preserve every case and skip before measuring shard maximum and cost", () => {
  const result = summarizeSamples(fixtures(), sha);
  assert.equal(result.rounds.length, 3);
  for (const round of result.rounds) {
    assert.equal(round.tests, 3);
    assert.equal(round.shardMaxMs, 600);
    assert.equal(round.shardSumMs, 1000);
    assert.equal(round.changePercent, -40);
  }
});

test("failed, missing, duplicate and retried samples are never silently ranked", () => {
  assert.throws(() => summarizeSamples(fixtures().slice(1), sha), /Missing/);
  const duplicate = fixtures();
  duplicate[1] = duplicate[0]!;
  assert.throws(() => summarizeSamples(duplicate, sha), /duplicate/);
  for (const change of [
    (s: PublicSample) => {
      s.eligible = false;
    },
    (s: PublicSample) => {
      s.attempts[0]!.retry = 1;
    },
    (s: PublicSample) => {
      s.attempts[0]!.status = "failed";
    },
    (s: PublicSample) => {
      s.attempts[0]!.status = "skipped";
    },
    (s: PublicSample) => {
      s.globalErrors = 1;
    },
    (s: PublicSample) => {
      s.selected.pop();
    },
  ]) {
    const values = fixtures();
    change(values[1]!);
    assert.throws(() => summarizeSamples(values, sha));
  }
});

test("a mixed shard reaches and rejects changed skip outcomes", () => {
  const values = fixtures();
  values[2]!.attempts[1]!.status = "passed";
  assert.throws(
    () => summarizeSamples(values, sha),
    /Changed skip or expected status/,
  );
});

test("baseline outcomes and expected status remain identical across rounds", () => {
  for (const field of ["status", "expectedStatus"] as const) {
    const values = fixtures();
    for (const id of ["r2-baseline", "r2-shard-2"]) {
      const sample = values.find((value) => value.id === id)!;
      const third = sample.attempts.find(
        (value) => value.id === sample.full[2]!.id,
      )!;
      if (field === "status") third.status = "passed";
      else third.expectedStatus = "failed";
    }
    assert.throws(
      () => summarizeSamples(values, sha),
      /Changed skip or expected status/,
    );
  }
});

test("source, independent runner, resource class and unchanged retry/timeout contract are required", () => {
  assert.deepEqual(checkoutRevisionArguments("/__w/project/project"), [
    "-c",
    "safe.directory=/__w/project/project",
    "rev-parse",
    "HEAD",
  ]);
  assert.deepEqual(
    checkoutRevisionArguments("/__w/project/project/"),
    checkoutRevisionArguments("/__w/project/project"),
  );
  for (const invalid of ["relative", "/", "*", "/tmp/*", "/tmp/\nrepo"])
    assert.throws(() => checkoutRevisionArguments(invalid));
  for (const change of [
    (s: PublicSample[]) => {
      s[1]!.runner = s[0]!.runner;
    },
    (s: PublicSample[]) => {
      s[1]!.sourceSha = "b".repeat(40);
    },
    (s: PublicSample[]) => {
      s[1]!.cpuCount = 2;
    },
    (s: PublicSample[]) => {
      s[1]!.effectiveMemoryBytes = 8 * 1024 ** 3;
    },
    (s: PublicSample[]) => {
      s[1]!.node = "v24.22.2";
    },
  ]) {
    const values = fixtures();
    change(values);
    assert.throws(() => summarizeSamples(values, sha));
  }
  const value = fixtures()[0]!;
  for (const contract of [
    { ...value.contract, workers: 4 },
    { ...value.contract, retries: 0 },
    { ...value.contract, timeout: 60000 },
    { ...value.contract, expectTimeout: 10000 },
  ])
    assert.throws(() => parsePublicSample({ ...value, contract }));
});

test("v2 requires an applied exact memory cap and never reinterprets legacy host-memory samples", () => {
  for (const host of [15.33, 15.61]) {
    const observed = readBenchmarkMemory(
      Math.floor(host * 1024 ** 3),
      benchmarkMemoryLimitBytes,
    );
    assert.equal(observed.effectiveMemoryBytes, benchmarkMemoryLimitBytes);
    assert.equal(observed.hostMemoryBytes, Math.floor(host * 1024 ** 3));
  }
  for (const limit of [
    0,
    -1,
    NaN,
    Infinity,
    13 * 1024 ** 3,
    15 * 1024 ** 3,
    benchmarkMemoryLimitBytes + 1,
  ])
    assert.throws(
      () => readBenchmarkMemory(16 * 1024 ** 3, limit),
      /not applied/,
    );
  for (const host of [0, NaN, Infinity, benchmarkMemoryLimitBytes - 1])
    assert.throws(
      () => readBenchmarkMemory(host, benchmarkMemoryLimitBytes),
      /not applied/,
    );
  const legacy = { ...fixtures()[0]!, version: 1, memoryBytes: 16 * 1024 ** 3 };
  assert.throws(() => parsePublicSample(legacy));
  const mixed = fixtures();
  mixed[0]!.hostMemoryBytes = Math.floor(15.33 * 1024 ** 3);
  const summary = summarizeSamples(mixed, sha);
  assert.equal(summary.version, 2);
  assert.equal(summary.memory.effectiveBytes, benchmarkMemoryLimitBytes);
  assert.equal(summary.memory.hostMinBytes, mixed[0]!.hostMemoryBytes);
  assert.throws(() => summarizeSamples([legacy, ...mixed.slice(1)], sha));
  for (const field of ["effectiveMemoryBytes", "constrainedMemoryBytes"])
    assert.throws(() =>
      parsePublicSample({
        ...mixed[0],
        [field]: benchmarkMemoryLimitBytes + 1,
      }),
    );
});

test("public summary accepts only allowlisted counters and hashes, never raw diagnostics", () => {
  const value = fixtures()[0]!;
  assert.equal(
    parsePublicSample({
      ...value,
      attempts: [{ ...value.attempts[0], failureLine: 17 }],
    }).attempts[0]!.failureLine,
    17,
  );
  for (const failureLine of [-1, 0, 1.5, 1_000_001, "private-path:17"])
    assert.throws(() =>
      parsePublicSample({
        ...value,
        attempts: [{ ...value.attempts[0], failureLine }],
      }),
    );
  for (const key of ["stdout", "url", "error", "attachments", "headers"])
    assert.throws(
      () => parsePublicSample({ ...value, [key]: "sensitive-value" }),
      (error: Error) => !error.message.includes("sensitive-value"),
    );
  assert.throws(() =>
    parsePublicSample({
      ...value,
      attempts: [{ ...value.attempts[0], message: "sensitive-value" }],
    }),
  );
  const redacted = redactInventory([
    {
      id: opaqueId("first"),
      file: "/private/sensitive-path",
      project: "chromium-desktop",
    },
  ]);
  assert.ok(!JSON.stringify(redacted).includes("sensitive"));
  const main = {
    actualCount: 2,
    roleCount: 1,
    domCount: 2,
    pendingCount: 0,
    bodyCount: 1,
    bodyVisible: true,
  };
  const withMain = {
    ...value,
    attempts: [{ ...value.attempts[0], failureMain: main }],
  };
  assert.deepEqual(parsePublicSample(withMain).attempts[0]!.failureMain, main);
  for (const invalid of [
    { ...main, actualCount: 1001 },
    { ...main, roleCount: -1 },
    { ...main, message: "sensitive-value" },
    { ...main, bodyVisible: "true" },
  ]) {
    assert.throws(
      () =>
        parsePublicSample({
          ...withMain,
          attempts: [{ ...withMain.attempts[0], failureMain: invalid }],
        }),
      (error: Error) => !error.message.includes("sensitive-value"),
    );
  }
});

test("experiment workflow pins independent jobs and leaves the existing CI matrix and gates intact", () => {
  const require = createRequire(
    new URL("../apps/docs-backend/package.json", import.meta.url),
  );
  const { parse } = require("yaml") as { parse: (text: string) => any };
  const workflow = parse(
    readFileSync(
      new URL("../.github/workflows/docs-e2e-sharding.yml", import.meta.url),
      "utf8",
    ),
  );
  const existing = parse(
    readFileSync(
      new URL("../.github/workflows/ci.yml", import.meta.url),
      "utf8",
    ),
  );
  assert.deepEqual(workflow.jobs.sample.strategy.matrix.id, [...sampleIds]);
  assert.equal(workflow.jobs.sample.strategy["fail-fast"], false);
  assert.equal(workflow.jobs.sample.needs, "preflight");
  assert.equal(
    workflow.jobs.preflight.container.image,
    existing.jobs["docs-browser"].container.image,
  );
  assert.equal(workflow.jobs.sample.strategy["max-parallel"], 3);
  for (const job of ["preflight", "sample", "compare"])
    assert.equal(workflow.jobs[job]["runs-on"], "ubuntu-24.04");
  assert.equal(
    workflow.jobs.sample.container.image,
    existing.jobs["docs-browser"].container.image,
  );
  for (const job of ["preflight", "sample"])
    assert.equal(
      workflow.jobs[job].container.options,
      "--init --ipc=host --memory=14g --memory-swap=14g",
    );
  // A skipped experimental job would block the strict squash preflight on unrelated PRs.
  assert.deepEqual(workflow.on, { workflow_dispatch: null });
  const branchGate =
    "github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main'";
  assert.equal(workflow.jobs.preflight.if, branchGate);
  assert.equal(workflow.jobs.sample.if, branchGate);
  for (const job of ["preflight", "sample", "compare"]) {
    const checkout = workflow.jobs[job].steps[0];
    assert.ok(checkout.uses.startsWith("actions/checkout@"));
    assert.equal(checkout.with.ref, "${{ github.sha }}");
    assert.equal(checkout.with["persist-credentials"], false);
  }
  assert.equal(
    workflow.jobs.preflight.steps[1].env.EXPECTED_SOURCE_SHA,
    "${{ github.sha }}",
  );
  assert.equal(
    workflow.jobs.compare.steps.at(-1).env.DOCS_E2E_SOURCE_SHA,
    "${{ github.sha }}",
  );
  assert.deepEqual(workflow.env, {
    DOCS_CI_SYNTHETIC: "1",
    DOCS_CONTENT_SOURCE: "legacy",
  });
  const prepare = workflow.jobs.sample.steps.findIndex(
    (step: any) => step.run === "node scripts/prepare-ci-docs-content.mts",
  );
  const install = workflow.jobs.sample.steps.findIndex(
    (step: any) => step.run === "pnpm install --frozen-lockfile",
  );
  assert.ok(prepare >= 0 && install > prepare);
  const memoryCheck = workflow.jobs.sample.steps.findIndex(
    (step: any) => step.name === "Verify effective benchmark memory limit",
  );
  const measurement = workflow.jobs.sample.steps.findIndex(
    (step: any) => step.id === "measure",
  );
  assert.ok(memoryCheck > install && memoryCheck < measurement);
  assert.ok(
    workflow.jobs.sample.steps[memoryCheck].run.includes(
      "process.constrainedMemory()",
    ),
  );
  assert.deepEqual(workflow.permissions, { contents: "read" });
  assert.equal(workflow.on.pull_request_target, undefined);
  assert.equal(workflow.jobs.sample["continue-on-error"], undefined);
  const upload = workflow.jobs.sample.steps.find((step: any) =>
    step.uses?.startsWith("actions/upload-artifact@"),
  );
  assert.equal(upload.with.path, "${{ steps.measure.outputs.summary }}");
  const measure = workflow.jobs.sample.steps.find(
    (step: any) => step.id === "measure",
  );
  assert.ok(measure.run.includes("summary=%s/e2e-public/sample.json"));
  assert.equal(measure.env.DOCS_E2E_SOURCE_SHA, "${{ github.sha }}");
  assert.equal(upload.with["if-no-files-found"], "error");
  assert.ok(upload.with.name.includes("${{ github.run_attempt }}"));
  assert.ok(workflow.jobs.compare.if.includes("always()"));
  assert.ok(
    workflow.jobs.compare.steps
      .at(-1)
      .run.includes('test "$SAMPLE_RESULT" = success'),
  );
  assert.equal(existing.jobs["docs-browser"].strategy.matrix.include.length, 5);
  assert.ok(existing.jobs.test.needs.includes("docs-browser"));
});
