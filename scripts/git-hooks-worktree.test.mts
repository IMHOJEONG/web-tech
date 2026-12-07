import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(import.meta.url);
const hooksModule = require.resolve("simple-git-hooks");
const hooksCli = path.join(path.dirname(hooksModule), "cli.js");
const commitlintCli = path.join(
  path.dirname(require.resolve("@commitlint/cli/package.json")),
  "cli.js",
);
const manifest = JSON.parse(
  readFileSync(path.join(root, "package.json"), "utf8"),
);
const hookNames = ["pre-commit", "commit-msg", "pre-push"] as const;
const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;

function fixture(t: { after(fn: () => void): void }, linked: boolean) {
  const directory = realpathSync(
    mkdtempSync(path.join(os.tmpdir(), "git-hooks-worktree-")),
  );
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const primary = path.join(directory, "main ' $(printf injected) ; checkout");
  const checkout = linked
    ? path.join(directory, "linked ' $(printf injected) ; checkout")
    : primary;
  const home = path.join(directory, "home");
  const template = path.join(directory, "template");
  mkdirSync(home);
  mkdirSync(template);
  const globalConfig = path.join(home, "gitconfig");
  writeFileSync(globalConfig, "");
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("GIT_") || key.startsWith("SKIP_")) delete env[key];
  }
  delete env.SIMPLE_GIT_HOOKS_RC;
  Object.assign(env, {
    HOME: home,
    GIT_CONFIG_GLOBAL: globalConfig,
    GIT_CONFIG_NOSYSTEM: "1",
    PATH: [
      path.dirname(process.execPath),
      path.join(root, "node_modules/.bin"),
      process.env.PATH,
    ].join(path.delimiter),
  });
  const options = (cwd: string) => ({
    cwd,
    env,
    encoding: "utf8" as const,
    shell: false as const,
    timeout: 30_000,
  });
  function gitResult(args: string[], cwd = checkout) {
    return spawnSync("git", args, options(cwd));
  }
  function node(args: string[], cwd = checkout) {
    return spawnSync(process.execPath, args, options(cwd));
  }
  function git(args: string[], cwd = checkout) {
    const result = gitResult(args, cwd);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    return result.stdout.trim();
  }
  git(["init", "--quiet", `--template=${template}`, primary], directory);
  git(["config", "user.name", "Hook Fixture"], primary);
  git(["config", "user.email", "fixture@example.invalid"], primary);
  git(["config", "commit.gpgsign", "false"], primary);
  git(["commit", "--quiet", "--allow-empty", "-m", "initial fixture"], primary);
  if (linked)
    git(["worktree", "add", "--quiet", "--detach", checkout], primary);
  const uninstallScript = path.join(checkout, "remove-hooks.cjs");
  writeFileSync(
    uninstallScript,
    `require(process.argv[2]).removeHooks(process.cwd()).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
`,
  );
  return {
    directory,
    primary,
    checkout,
    node,
    git,
    gitResult,
    uninstallScript,
  };
}

test("root lifecycle keeps all publication, format, documentation and message gates", () => {
  assert.equal(manifest.scripts.prepare, "simple-git-hooks");
  assert.deepEqual(manifest["simple-git-hooks"], {
    "commit-msg":
      './scripts/pnpmw.sh publication:message "$1" && ./scripts/pnpmw.sh exec commitlint --edit "$1"',
    "pre-commit":
      "./scripts/pnpmw.sh format:staged:check && ./scripts/pnpmw.sh validate:docs --staged && ./scripts/pnpmw.sh publication:staged",
    "pre-push": "./scripts/pnpmw.sh publication:push",
  });
});

test("the exact repository hook commands install in a linked worktree without checkout-specific paths", (t) => {
  const f = fixture(t, true);
  writeFileSync(
    path.join(f.checkout, "package.json"),
    JSON.stringify({ "simple-git-hooks": manifest["simple-git-hooks"] }),
  );
  const result = f.node([hooksCli]);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.doesNotMatch(result.stdout + result.stderr, /ENOTDIR|\[ERROR\]/);
  for (const name of hookNames) {
    const hook = path.resolve(
      f.checkout,
      f.git(["rev-parse", "--git-path", `hooks/${name}`]),
    );
    const contents = readFileSync(hook, "utf8");
    assert.ok(contents.endsWith(manifest["simple-git-hooks"][name]));
    assert.ok(!contents.includes(f.checkout));
    assert.ok(statSync(hook).mode & 0o111);
  }
});

for (const linked of [false, true]) {
  for (const hooksPath of ["default", "relative", "absolute"] as const) {
    test(`${linked ? "linked worktree" : "main checkout"}: ${hooksPath} hooks install and enforce real Git operations`, (t) => {
      const f = fixture(t, linked);
      if (hooksPath !== "default") {
        f.git([
          "config",
          "--local",
          "core.hooksPath",
          hooksPath === "relative"
            ? ".custom hooks"
            : path.join(f.directory, "absolute hooks"),
        ]);
      }
      const marker = path.join(f.checkout, ".git");
      const originalMarker = linked ? readFileSync(marker, "utf8") : null;
      const originalConfig = f.git(["config", "--local", "--list"]);
      const probe = path.join(f.checkout, "hook-probe.mjs");
      writeFileSync(
        probe,
        `import fs from 'node:fs';
const name = process.argv[2];
fs.appendFileSync('hook-events.jsonl', JSON.stringify({name, cwd:process.cwd()})+'\\n');
if(fs.existsSync('block-'+name))process.exit(1);
`,
      );
      const command = (name: string) =>
        `${quote(process.execPath)} ${quote(probe)} ${name}`;
      writeFileSync(
        path.join(f.checkout, "package.json"),
        JSON.stringify({
          private: true,
          scripts: { prepare: manifest.scripts.prepare },
          "simple-git-hooks": {
            "pre-commit": command("pre-commit"),
            "commit-msg": `${command("commit-msg")} && ${quote(process.execPath)} ${quote(commitlintCli)} --config ${quote(path.join(root, "commitlint.config.mjs"))} --edit "$1"`,
            "pre-push": command("pre-push"),
          },
        }),
      );
      // Invoke prepare's official CLI without an intermediate shell.
      const install = () => {
        const result = f.node([hooksCli]);
        assert.equal(result.status, 0, result.stdout + result.stderr);
        assert.doesNotMatch(result.stdout + result.stderr, /ENOTDIR|\[ERROR\]/);
      };
      install();
      const paths = hookNames.map((name) =>
        path.resolve(
          f.checkout,
          f.git(["rev-parse", "--git-path", `hooks/${name}`]),
        ),
      );
      const before = paths.map((file) => readFileSync(file, "utf8"));
      for (const file of paths) assert.ok(statSync(file).mode & 0o111);
      install();
      assert.deepEqual(
        paths.map((file) => readFileSync(file, "utf8")),
        before,
      );
      assert.equal(f.git(["config", "--local", "--list"]), originalConfig);
      if (linked) {
        assert.equal(readFileSync(marker, "utf8"), originalMarker);
        if (hooksPath === "default") {
          assert.equal(
            path.dirname(paths[0]!),
            path.join(f.primary, ".git/hooks"),
          );
        }
      }

      const initial = f.git(["rev-parse", "HEAD"]);
      const badMessage = f.gitResult([
        "commit",
        "--quiet",
        "--allow-empty",
        "-m",
        "not a conventional message",
      ]);
      assert.notEqual(badMessage.status, 0);
      assert.match(
        badMessage.stdout + badMessage.stderr,
        /type-empty|subject-empty/,
      );
      assert.equal(f.git(["rev-parse", "HEAD"]), initial);
      const blockCommit = path.join(f.checkout, "block-pre-commit");
      writeFileSync(blockCommit, "synthetic rejection");
      assert.notEqual(
        f.gitResult([
          "commit",
          "--quiet",
          "--allow-empty",
          "-m",
          "test(repo-tooling): fixture",
        ]).status,
        0,
      );
      assert.equal(f.git(["rev-parse", "HEAD"]), initial);
      rmSync(blockCommit);
      f.git([
        "commit",
        "--quiet",
        "--allow-empty",
        "-m",
        "test(repo-tooling): fixture",
      ]);

      const remote = path.join(f.directory, "remote.git");
      f.git(["init", "--quiet", "--bare", remote]);
      f.git(["remote", "add", "fixture", remote]);
      const blockPush = path.join(f.checkout, "block-pre-push");
      writeFileSync(blockPush, "synthetic rejection");
      const pushArgs = [
        "push",
        "--quiet",
        "fixture",
        "HEAD:refs/heads/verified",
      ];
      assert.notEqual(f.gitResult(pushArgs).status, 0);
      assert.equal(
        f.git(["--git-dir", remote, "for-each-ref", "refs/heads"]),
        "",
      );
      rmSync(blockPush);
      f.git(pushArgs);
      assert.equal(
        f.git(["--git-dir", remote, "rev-parse", "refs/heads/verified"]),
        f.git(["rev-parse", "HEAD"]),
      );
      const events = readFileSync(
        path.join(f.checkout, "hook-events.jsonl"),
        "utf8",
      )
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as { name: string; cwd: string });
      for (const name of hookNames)
        assert.ok(events.some((e) => e.name === name));
      assert.ok(events.every((e) => e.cwd === f.checkout));

      const uninstall = f.node([f.uninstallScript, hooksModule]);
      assert.equal(uninstall.status, 0, uninstall.stderr);
      for (const file of paths) assert.equal(existsSync(file), false);
    });
  }
}
