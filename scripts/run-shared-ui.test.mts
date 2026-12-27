import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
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

test("exited parent with an inherited open output pipe is not a pass", async () => {
  await assert.rejects(
    run(
      passed +
        `
    spawn(process.execPath,["-e","setTimeout(()=>{},5000)"],{stdio:["ignore","ignore","inherit"]}).unref()
  `,
    ),
    /shutdown timeout at output/,
  );
});

test("startup error cannot pass or leave the supervisor running", async () => {
  await assert.rejects(supervise("/nonexistent/shared-ui-test", []), /ENOENT/);
});
