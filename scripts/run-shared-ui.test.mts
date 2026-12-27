import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { supervise } from "./run-shared-ui.mts";

const reporter = new URL("./shared-ui-lifecycle.mts", import.meta.url).href;
const run = (body: string) =>
  supervise(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
  import Reporter from ${JSON.stringify(reporter)};
  import {spawn} from 'node:child_process';
  const r = new Reporter();
  ${body}
  `,
    ],
    500,
    300,
  );
const passed = 'r.onEnd({status:"passed"}); r.onExit();';

test("the CI path runs the original suite and keeps the consumer job separate", () => {
  const workflow = readFileSync(
    new URL("../.github/workflows/ci.yml", import.meta.url),
    "utf8",
  );
  assert.match(
    workflow,
    /if \[ "\$\{\{ matrix.suite \}\}" = "test:ui" \]; then\s+node scripts\/run-shared-ui.mts\s+else\s+pnpm --filter docs \$\{\{ matrix.suite \}\}/,
  );
});

test("normal completion and zero exit are both required", async () => {
  await run(passed);
  await assert.rejects(
    run('console.log("68 passed")'),
    /Missing or unsuccessful/,
  );
  await assert.rejects(
    run('r.onEnd({status:"failed"});r.onExit()'),
    /Missing or unsuccessful/,
  );
  await assert.rejects(run(passed + "process.exitCode=7;"), /failed: 7/);
});

test("the shutdown guard does not limit execution before results", async () => {
  await run("await new Promise(resolve=>setTimeout(resolve,650));" + passed);
});

test("a signalled command is not a normal exit", async () => {
  await assert.rejects(
    run(passed + 'process.kill(process.pid,"SIGTERM");'),
    /failed: null/,
  );
});

test("result alone does not mask a reporter stuck during cleanup", async () => {
  await assert.rejects(
    run('r.onEnd({status:"passed"});setTimeout(()=>{},5000)'),
    /shutdown timeout at reporter/,
  );
});

test("runner not exiting after reporter completion is a failure", async () => {
  await assert.rejects(
    run(passed + 'process.on("SIGTERM",()=>{});setTimeout(()=>{},5000)'),
    /shutdown timeout at runner/,
  );
});

test("a completed runner does not mask a stuck package manager", async () => {
  await assert.rejects(
    run(`
    spawn(process.execPath, ['--input-type=module','-e',
      'import Reporter from ${JSON.stringify(reporter)};const r=new Reporter();${passed}'], {stdio:'ignore'});
    setTimeout(()=>{},5000);
  `),
    /shutdown timeout at pnpm/,
  );
});

async function assertProcessGone(pid: number) {
  assert.ok(Number.isSafeInteger(pid) && pid > 0);
  const deadline = performance.now() + 2_000;
  do {
    try {
      process.kill(pid, 0);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ESRCH") return;
      throw error;
    }
    await delay(25);
  } while (performance.now() < deadline);
  assert.fail("descendant survived shutdown");
}

test("output timeout terminates a descendant that ignores SIGTERM", async () => {
  const dir = mkdtempSync(join(tmpdir(), "shared-ui-descendant-"));
  const pidFile = join(dir, "pid");
  const termFile = join(dir, "term");
  // Removing the fixture directory stops even a leaked process without
  // signalling a possibly reused PID. The timer also bounds an aborted test.
  const descendant = `
    const {existsSync, writeFileSync} = require("node:fs");
    process.on("SIGTERM", () => writeFileSync(${JSON.stringify(termFile)}, "received"));
    const watch = setInterval(() => {
      if (!existsSync(${JSON.stringify(dir)})) clearInterval(watch);
    }, 50);
    setTimeout(() => clearInterval(watch), 30_000).unref();
    writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
    process.send("ready");
  `;

  try {
    await assert.rejects(
      run(`
        const child = spawn(process.execPath, ["-e", ${JSON.stringify(descendant)}], {
          stdio: ["ignore", "ignore", "inherit", "ipc"]
        });
        child.once("message", () => {
          child.disconnect();
          child.unref();
          ${passed}
        });
      `),
      /shutdown timeout at output/,
    );
    await assertProcessGone(Number(readFileSync(pidFile, "utf8")));
    assert.ok(
      existsSync(termFile),
      "descendant missed SIGTERM before escalation",
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("startup error cannot pass or leave the supervisor running", async () => {
  await assert.rejects(supervise("/nonexistent/shared-ui-test", []), /ENOENT/);
});
