import assert from "node:assert/strict";
import test from "node:test";
import { Writable } from "node:stream";
import {
  createWriteStream,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runOwnedProcess } from "../apps/docs/scripts/e2e-owned-process.ts";
import {
  acquireBenchmarkLease,
  benchmarkLeaseFile,
} from "../apps/docs/scripts/e2e-performance.ts";

test("owned process completion waits for the private log to finish", async () => {
  let release!: () => void;
  let finalStarted!: () => void;
  const started = new Promise<void>((resolve) => {
    finalStarted = resolve;
  });
  const chunks: string[] = [];
  const log = new Writable({
    write(chunk, _encoding, callback) {
      chunks.push(String(chunk));
      callback();
    },
    final(callback) {
      release = callback;
      finalStarted();
    },
  });
  let completed = false;
  const result = runOwnedProcess(
    process.execPath,
    ["-e", 'process.stdout.write("synthetic")'],
    {
      cwd: tmpdir(),
      env: process.env,
      log,
    },
  ).then((code) => {
    completed = true;
    return code;
  });
  await started;
  assert.equal(completed, false);
  release();
  assert.equal(await result, 0);
  assert.equal(chunks.join(""), "synthetic");
});

for (const ignoreTermination of [false, true]) {
  test(
    `private log errors stop and reap the owned child before releasing the lease (ignore TERM=${ignoreTermination})`,
    { timeout: 10000 },
    async () => {
      const directory = mkdtempSync(join(tmpdir(), "docs-owned-child-"));
      const pidFile = join(directory, "child.pid");
      const release = acquireBenchmarkLease(directory);
      const log = new Writable({
        write(_chunk, _encoding, callback) {
          callback(new Error("synthetic disk write failure"));
        },
      });
      try {
        await assert.rejects(
          runOwnedProcess(
            process.execPath,
            [
              "-e",
              'const fs = require("node:fs"); if (process.env.IGNORE_TERM === "1") process.on("SIGTERM", () => {}); fs.writeFileSync(process.env.CHILD_PID_FILE, String(process.pid)); setInterval(() => process.stdout.write("synthetic"), 10);',
            ],
            {
              cwd: directory,
              env: {
                ...process.env,
                CHILD_PID_FILE: pidFile,
                IGNORE_TERM: ignoreTermination ? "1" : "0",
              },
              log,
            },
          ),
          /Private benchmark log failed/,
        );
        const pid = Number(readFileSync(pidFile, "utf8"));
        assert.ok(Number.isSafeInteger(pid) && pid > 0);
        assert.throws(
          () => process.kill(pid, 0),
          (error: NodeJS.ErrnoException) => error.code === "ESRCH",
        );
        assert.equal(existsSync(benchmarkLeaseFile(directory)), true);
      } finally {
        release();
        rmSync(directory, { recursive: true, force: true });
      }
    },
  );
}

test("a final log flush failure cannot be reported as a successful command", async () => {
  const log = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
    final(callback) {
      callback(new Error("synthetic final flush failure"));
    },
  });
  await assert.rejects(
    runOwnedProcess(
      process.execPath,
      ["-e", 'process.stdout.write("synthetic")'],
      {
        cwd: tmpdir(),
        env: process.env,
        log,
      },
    ),
    /Private benchmark log failed/,
  );
});

test(
  "a real log open error is handled before the checkout lease is released",
  { timeout: 10000 },
  async () => {
    const directory = mkdtempSync(join(tmpdir(), "docs-owned-open-"));
    const pidFile = join(directory, "child.pid");
    const release = acquireBenchmarkLease(directory);
    const log = createWriteStream(directory, { flags: "wx", mode: 0o600 });
    try {
      await assert.rejects(
        runOwnedProcess(
          process.execPath,
          [
            "-e",
            'require("node:fs").writeFileSync(process.env.CHILD_PID_FILE, String(process.pid)); setInterval(() => {}, 1000);',
          ],
          {
            cwd: directory,
            env: { ...process.env, CHILD_PID_FILE: pidFile },
            log,
          },
        ),
        /Private benchmark log failed/,
      );
      if (existsSync(pidFile)) {
        const pid = Number(readFileSync(pidFile, "utf8"));
        assert.ok(Number.isSafeInteger(pid) && pid > 0);
        assert.throws(
          () => process.kill(pid, 0),
          (error: NodeJS.ErrnoException) => error.code === "ESRCH",
        );
      }
      assert.equal(log.destroyed, true);
      assert.equal(existsSync(benchmarkLeaseFile(directory)), true);
    } finally {
      release();
      rmSync(directory, { recursive: true, force: true });
    }
  },
);

test("spawn failures finish the log and propagate without an unhandled stream error", async () => {
  const directory = mkdtempSync(join(tmpdir(), "docs-owned-spawn-"));
  const log = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  try {
    await assert.rejects(
      runOwnedProcess(join(directory, "missing-executable"), [], {
        cwd: directory,
        env: process.env,
        log,
      }),
      /Benchmark child failed to start or stop/,
    );
    assert.equal(log.writableFinished, true);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("an ordinary nonzero child status is preserved for the caller gate", async () => {
  const log = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  assert.equal(
    await runOwnedProcess(process.execPath, ["-e", "process.exit(17)"], {
      cwd: tmpdir(),
      env: process.env,
      log,
    }),
    17,
  );
});
