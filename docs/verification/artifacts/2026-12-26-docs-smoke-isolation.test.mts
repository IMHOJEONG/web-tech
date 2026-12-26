import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { waitForDeployment } from "../../../apps/docs/scripts/production-deployment.ts";

const root = new URL("../../../", import.meta.url);
const { parse } = createRequire(
  new URL("apps/docs-backend/package.json", root),
)("yaml");
const workflow = parse(
  readFileSync(
    new URL(".github/workflows/docs-production-smoke.yml", root),
    "utf8",
  ),
);
const group: string = workflow.concurrency.group;
const current = "b".repeat(40);
const previous = "a".repeat(40);
const project = {
  environment: "Production – web-tech",
  creator: { login: "vercel[bot]" },
};

// Model only the two-run cancellation rule. GitHub does not schedule these calls.
async function overlap(template: string, first: string, second: string) {
  const entered = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const running = new Map<string, AbortController>();
  function start(sha: string, hold: boolean) {
    const key = template.replace("${{ github.sha }}", sha);
    if (workflow.concurrency["cancel-in-progress"]) running.get(key)?.abort();
    const ctrl = new AbortController();
    running.set(key, ctrl);
    return waitForDeployment(sha, 1, async <T,>(path: string): Promise<T> => {
      if (path.startsWith("/deployments?"))
        return [{ ...project, sha, id: 7 }] as T;
      if (path === "/deployments/7/statuses?per_page=1") {
        if (hold) {
          entered.resolve();
          await release.promise;
          if (ctrl.signal.aborted) throw new Error("cancelled");
        }
        return [{ ...project, state: "success" }] as T;
      }
      assert.equal(path, "/git/ref/heads/main");
      return { object: { sha: current } } as T;
    }).catch((error: Error) => error.message);
  }
  const a = start(first, true);
  await entered.promise;
  const b = await start(second, false);
  release.resolve();
  return [await a, b];
}

test("a shared group loses the current run to an old retry", async () => {
  assert.deepEqual(await overlap("docs-production-smoke", current, previous), [
    "cancelled",
    "Superseded SHA",
  ]);
});

test("distinct SHAs preserve the current run in either order", async () => {
  assert.equal(group, "docs-production-smoke-${{ github.sha }}");
  for (let n = 0; n < 20; n++) {
    assert.deepEqual(await overlap(group, current, previous), [
      7,
      "Superseded SHA",
    ]);
    assert.deepEqual(await overlap(group, previous, current), [
      "Superseded SHA",
      7,
    ]);
  }
});

test("same SHA still replaces an earlier run", async () => {
  assert.deepEqual(await overlap(group, current, current), ["cancelled", 7]);
});

// Run the unmodified CLI in a fresh process with no inherited credentials.
// Replace fetch before the entry point runs; never fall through to the network.
function confirm(state: string, expected: number, main = current) {
  const responses = [
    [{ ...project, sha: current, id: 7 }],
    [{ ...project, state }],
    { object: { sha: main } },
  ];
  const stub = `const replies = ${JSON.stringify(responses)};
    globalThis.fetch = async () => Response.json(replies.shift());`;
  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "data:text/javascript," + encodeURIComponent(stub),
      fileURLToPath(
        new URL("apps/docs/scripts/production-deployment.ts", root),
      ),
      "--confirm",
    ],
    {
      env: {
        GITHUB_SHA: current,
        EXPECTED_DEPLOYMENT: String(expected),
        GH_TOKEN: "synthetic",
      },
      encoding: "utf8",
      timeout: 5000,
    },
  );
  assert.ifError(result.error);
  return [result.status, result.stdout.trim(), result.stderr.trim()];
}

test("the real confirmation CLI accepts only the matching deployment", () => {
  assert.deepEqual(confirm("success", 7), [0, "deployment=7", ""]);
});

test("deployment failure, changed ID and superseded SHA exit nonzero without printing input", () => {
  const failure = [
    1,
    "",
    "Blog production deployment not confirmed for current main.",
  ];
  assert.deepEqual(confirm("failure", 7), failure);
  assert.deepEqual(confirm("success", 8), failure);
  assert.deepEqual(confirm("success", 7, previous), failure);
});
