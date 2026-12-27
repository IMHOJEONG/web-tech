import { writeFileSync } from "node:fs";
import { join } from "node:path";

// A private channel independent of Playwright's list output and its pipes.
export default class SharedUiLifecycle {
  onEnd(result: { status: string }) {
    const dir = process.env.SHARED_UI_LIFECYCLE_DIR;
    if (!dir) throw new Error("Missing UI lifecycle directory");
    writeFileSync(join(dir, "result"), result.status);
    process.once("exit", (code) =>
      writeFileSync(join(dir, "runner"), String(code)),
    );
  }

  onExit() {
    writeFileSync(
      join(process.env.SHARED_UI_LIFECYCLE_DIR!, "reporter"),
      "done",
    );
  }
}
