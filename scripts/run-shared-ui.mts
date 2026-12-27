import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const markers = ["result", "reporter", "runner"] as const;

// This supervisor is only used on POSIX CI. The test timeout is unchanged;
// the extra budget starts after results or an early exit, never at startup.
export async function supervise(
  command: string,
  args: string[],
  drainMs = 45_000,
  graceMs = 2_000,
) {
  if (process.platform === "win32")
    throw new Error("POSIX process groups required");
  const dir = mkdtempSync(join(tmpdir(), "shared-ui-"));
  const start = performance.now();
  const log = (message: string) =>
    console.error(
      `[shared-ui] +${Math.round(performance.now() - start)}ms ${message}`,
    );
  try {
    const child = spawn(command, args, {
      detached: true,
      env: { ...process.env, SHARED_UI_LIFECYCLE_DIR: dir },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.pipe(process.stdout, { end: false });
    child.stderr.pipe(process.stderr, { end: false });
    const seen = new Set<string>();
    let deadline: NodeJS.Timeout | undefined;
    let exited = false;
    const signalGroup = (signal: NodeJS.Signals) => {
      if (!child.pid) return;
      try {
        process.kill(-child.pid, signal);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
      }
    };
    const closed = once(child, "close");
    let abort!: (error: Error) => void;
    const interrupted = new Promise<never>((_, reject) => {
      abort = reject;
    });
    const cancel = () => abort(new Error("UI supervisor cancelled"));
    function arm() {
      deadline ??= setTimeout(() => {
        const stage = exited
          ? "output"
          : seen.has("runner")
            ? "pnpm"
            : seen.has("reporter")
              ? "runner"
              : "reporter";
        abort(new Error(`shutdown timeout at ${stage}`));
      }, drainMs);
    }
    function observe() {
      for (const name of markers) {
        if (!seen.has(name) && existsSync(join(dir, name))) {
          seen.add(name);
          log(name);
          arm();
        }
      }
    }
    const onExit = (code: number | null, signal: NodeJS.Signals | null) => {
      observe();
      exited = true;
      log(`pnpm exit=${code} signal=${signal}`);
      arm();
    };
    child.once("exit", onExit);
    const poll = setInterval(observe, 100);
    process.on("SIGINT", cancel);
    process.on("SIGTERM", cancel);
    let code: number | null;
    try {
      [code] = await Promise.race([closed, interrupted]);
      observe();
      log("output closed");
    } catch (error) {
      if (child.pid) {
        log((error as Error).message);
        signalGroup("SIGTERM");
        await Promise.race([closed, delay(graceMs, undefined, { ref: false })]);
        signalGroup("SIGKILL");
        child.stdout.destroy();
        child.stderr.destroy();
      }
      throw error;
    } finally {
      clearInterval(poll);
      clearTimeout(deadline);
      child.off("exit", onExit);
      process.off("SIGINT", cancel);
      process.off("SIGTERM", cancel);
    }
    if (code !== 0) throw new Error(`UI process failed: ${code}`);
    if (
      seen.size !== markers.length ||
      readFileSync(join(dir, "result"), "utf8") !== "passed" ||
      readFileSync(join(dir, "runner"), "utf8") !== "0"
    ) {
      throw new Error("Missing or unsuccessful Playwright completion");
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await supervise("pnpm", [
    "--filter",
    "docs",
    "test:ui",
    "--reporter=list,../../scripts/shared-ui-lifecycle.mts",
  ]);
}
