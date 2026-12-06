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
import { spawn, spawnSync } from "node:child_process";
import {
  runOwnedProcess,
  withBenchmarkLease,
} from "../apps/docs/scripts/e2e-owned-process.ts";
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

const quietLog = () =>
  new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });

test("lease scope releases preflight failures and repeated successful processes", async () => {
  const directory = mkdtempSync(join(tmpdir(), "docs-owned-lease-success-"));
  try {
    await assert.rejects(
      withBenchmarkLease(directory, async () => {
        throw new Error("synthetic preflight failure");
      }),
      /synthetic preflight failure/,
    );
    assert.equal(existsSync(benchmarkLeaseFile(directory)), false);
    await withBenchmarkLease(directory, async (run) => {
      for (let index = 0; index < 2; index++) {
        assert.equal(
          await run(process.execPath, ["-e", "process.exit(0)"], {
            cwd: directory,
            env: process.env,
            log: quietLog(),
          }),
          0,
        );
        assert.throws(() => acquireBenchmarkLease(directory), /already owns/);
      }
    });
    assert.equal(existsSync(benchmarkLeaseFile(directory)), false);
  } finally {
    rmSync(benchmarkLeaseFile(directory), { force: true });
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a caught nonzero process cannot clear uncertainty with another run", async () => {
  const directory = mkdtempSync(join(tmpdir(), "docs-owned-lease-failed-"));
  try {
    await assert.rejects(
      withBenchmarkLease(directory, async (run) => {
        assert.equal(
          await run(process.execPath, ["-e", "process.exit(17)"], {
            cwd: directory,
            env: process.env,
            log: quietLog(),
          }),
          17,
        );
        await assert.rejects(
          run(process.execPath, ["-e", "process.exit(0)"], {
            cwd: directory,
            env: process.env,
            log: quietLog(),
          }),
          /Previous benchmark process has not completed normally/,
        );
      }),
      /checkout lease retained/,
    );
    assert.throws(() => acquireBenchmarkLease(directory), /already owns/);
  } finally {
    rmSync(benchmarkLeaseFile(directory), { force: true });
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a post-process sample error also keeps the lease for manual recovery", async () => {
  const directory = mkdtempSync(join(tmpdir(), "docs-owned-result-error-"));
  const diagnosis = new Error("synthetic sample validation failure");
  try {
    await assert.rejects(
      withBenchmarkLease(directory, async (run) => {
        assert.equal(
          await run(process.execPath, ["-e", "process.exit(0)"], {
            cwd: directory,
            env: process.env,
            log: quietLog(),
          }),
          0,
        );
        throw diagnosis;
      }),
      (error: Error) => {
        assert.match(error.message, /checkout lease retained/);
        assert.equal(error.cause, diagnosis);
        return true;
      },
    );
    assert.throws(() => acquireBenchmarkLease(directory), /already owns/);
  } finally {
    rmSync(benchmarkLeaseFile(directory), { force: true });
    rmSync(directory, { recursive: true, force: true });
  }
});

function stopFixtureProcess(pidFile: string, marker: string) {
  if (!existsSync(pidFile)) return;
  const pid = Number(readFileSync(pidFile, "utf8"));
  assert.ok(Number.isSafeInteger(pid) && pid > 0);
  const identity = spawnSync("ps", ["-p", String(pid), "-o", "args="], {
    encoding: "utf8",
  });
  if (identity.status === 0 && identity.stdout.includes(marker)) {
    process.kill(pid, "SIGKILL");
  }
}

for (const failure of ["spawn", "flush"] as const) {
  test(`lease retention also covers ${failure} errors`, async () => {
    const directory = mkdtempSync(join(tmpdir(), "docs-owned-lease-error-"));
    const log = new Writable({
      write(_chunk, _encoding, callback) {
        callback();
      },
      final(callback) {
        callback(
          failure === "flush"
            ? new Error("synthetic flush failure")
            : undefined,
        );
      },
    });
    try {
      await assert.rejects(
        withBenchmarkLease(directory, async (run) => {
          await run(
            failure === "spawn"
              ? join(directory, "missing-executable")
              : process.execPath,
            ["-e", "process.exit(0)"],
            { cwd: directory, env: process.env, log },
          );
        }),
        /checkout lease retained/,
      );
      assert.throws(() => acquireBenchmarkLease(directory), /already owns/);
    } finally {
      rmSync(benchmarkLeaseFile(directory), { force: true });
      rmSync(directory, { recursive: true, force: true });
    }
  });
}

test(
  "lease remains reserved while a detached descendant survives runner cleanup",
  {
    timeout: 10000,
    skip: process.platform === "win32",
  },
  async () => {
    const directory = mkdtempSync(join(tmpdir(), "docs-owned-detached-"));
    const pidFile = join(directory, "descendant.pid");
    const log = new Writable({
      write(_chunk, _encoding, callback) {
        callback(new Error("synthetic log failure"));
      },
    });
    try {
      await assert.rejects(
        withBenchmarkLease(directory, async (run) => {
          await run(
            process.execPath,
            [
              "-e",
              'const cp=require("node:child_process"),fs=require("node:fs"); process.on("SIGTERM",()=>{}); const child=cp.spawn(process.execPath,["-e","setInterval(()=>{},1000)",process.env.FIXTURE_MARKER],{detached:true,stdio:"ignore"}); child.unref(); fs.writeFileSync(process.env.DESCENDANT_PID_FILE,String(child.pid)); setInterval(()=>process.stdout.write("synthetic"),10);',
            ],
            {
              cwd: directory,
              env: {
                ...process.env,
                FIXTURE_MARKER: directory,
                DESCENDANT_PID_FILE: pidFile,
              },
              log,
            },
          );
        }),
        /checkout lease retained/,
      );
      const pid = Number(readFileSync(pidFile, "utf8"));
      process.kill(pid, 0);
      assert.throws(() => acquireBenchmarkLease(directory), /already owns/);
    } finally {
      stopFixtureProcess(pidFile, directory);
      rmSync(benchmarkLeaseFile(directory), { force: true });
      rmSync(directory, { recursive: true, force: true });
    }
  },
);

test(
  "SIGTERM leaves the lease after the owning controller exits",
  {
    timeout: 10000,
    skip: process.platform === "win32",
  },
  async () => {
    const directory = mkdtempSync(join(tmpdir(), "docs-owned-signal-"));
    const ready = join(directory, "child.pid");
    const helper = new URL(
      "../apps/docs/scripts/e2e-owned-process.ts",
      import.meta.url,
    ).href;
    const controller = spawn(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        'import { Writable } from "node:stream"; const {withBenchmarkLease}=await import(process.env.OWNED_HELPER_URL); try { await withBenchmarkLease(process.env.FIXTURE_CHECKOUT, async(run)=>{await run(process.execPath,["-e",\'require("node:fs").writeFileSync(process.env.FIXTURE_READY,String(process.pid));setInterval(()=>{},1000)\',process.env.FIXTURE_CHECKOUT],{cwd:process.env.FIXTURE_CHECKOUT,env:process.env,log:new Writable({write(_c,_e,cb){cb();}})});}); } catch {process.exitCode=1;}',
      ],
      {
        cwd: directory,
        env: {
          ...process.env,
          OWNED_HELPER_URL: helper,
          FIXTURE_CHECKOUT: directory,
          FIXTURE_READY: ready,
        },
        stdio: "ignore",
      },
    );
    const closed = new Promise<number | null>((resolve, reject) => {
      controller.once("error", reject);
      controller.once("close", resolve);
    });
    try {
      const deadline = Date.now() + 5000;
      while (
        !existsSync(ready) &&
        Date.now() < deadline &&
        controller.exitCode === null
      )
        await new Promise((resolve) => setTimeout(resolve, 10));
      assert.equal(existsSync(ready), true);
      assert.equal(controller.kill("SIGTERM"), true);
      assert.equal(await closed, 1);
      assert.throws(() => acquireBenchmarkLease(directory), /already owns/);
    } finally {
      if (controller.exitCode === null && controller.signalCode === null)
        controller.kill("SIGKILL");
      await closed;
      stopFixtureProcess(ready, directory);
      rmSync(benchmarkLeaseFile(directory), { force: true });
      rmSync(directory, { recursive: true, force: true });
    }
  },
);
