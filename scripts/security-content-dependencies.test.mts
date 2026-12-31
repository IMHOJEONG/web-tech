import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const docs = createRequire(join(root, "apps/docs/package.json"));
const backend = createRequire(join(root, "apps/docs-backend/package.json"));
const radar = createRequire(join(root, "apps/vuln-radar/package.json"));
const prisma = createRequire(
  createRequire(join(root, "apps/vuln-radar-backend/package.json")).resolve(
    "prisma/package.json",
  ),
);
const prismaDev = createRequire(prisma.resolve("@prisma/dev"));

function packageVersion(request: NodeJS.Require, name: string): string {
  let directory = dirname(request.resolve(name));
  while (directory !== dirname(directory)) {
    try {
      const metadata = JSON.parse(
        readFileSync(join(directory, "package.json"), "utf8"),
      );
      if (metadata.name === name) return metadata.version;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    directory = dirname(directory);
  }
  throw new Error(`Cannot locate ${name}`);
}

const sanitize: (html: string, options: Record<string, unknown>) => string =
  docs("sanitize-html");

test("all locked copies meet the security floors for Dependabot #373–384", () => {
  const { satisfies } = docs("next/dist/compiled/semver");
  const { parseAllDocuments } = backend("yaml");
  const lock = parseAllDocuments(
    readFileSync(join(root, "pnpm-lock.yaml"), "utf8"),
  )
    .at(-1)
    .toJSON();
  const floors = {
    domutils: "4.1.0",
    "es-toolkit": "1.53.1",
    hono: "4.13.26",
    mysql2: "3.25.0",
    parse5: "8.1.1",
    "postcss-selector-parser": "7.1.8",
    "sanitize-html": "2.18.2",
  };
  for (const section of [lock.packages, lock.snapshots]) {
    for (const [name, minimum] of Object.entries(floors)) {
      const prefix = name + "@";
      const copies = Object.keys(section).filter((key) =>
        key.startsWith(prefix),
      );
      assert.ok(copies.length, `Missing inventory for ${name}`);
      for (const copy of copies) {
        const version = copy.slice(prefix.length).split("(")[0];
        assert.ok(satisfies(version, `>=${minimum}`), copy);
      }
    }
  }
});

test("docs HTML parsing and sanitization preserve multilingual text and safe links", async () => {
  const katex = createRequire(docs.resolve("rehype-katex"));
  const html = await import(
    pathToFileURL(katex.resolve("hast-util-from-html-isomorphic")).href
  );
  const clean = sanitize(
    '<p>한글 &amp; English <a href="/docs">Docs</a><script>ignored</script></p>',
    { allowedTags: ["p", "a"], allowedAttributes: { a: ["href"] } },
  );
  const paragraph = html.fromHtmlIsomorphic(clean, { fragment: true })
    .children[0];
  assert.equal(paragraph.tagName, "p");
  assert.equal(paragraph.children.length, 2);
  assert.equal(paragraph.children[0].value, "한글 & English ");
  assert.equal(paragraph.children[1].properties.href, "/docs");
  assert.equal(paragraph.children[1].children[0].value, "Docs");
});

test("sanitize-html rejects namespaced SMIL URL sinks without executing markup", () => {
  for (const prefix of ["svg", "xml", "xlink", "SVG"]) {
    for (const tag of [
      "animate",
      "animateColor",
      "animateMotion",
      "animateTransform",
      "set",
    ]) {
      const html = `<svg><a href="#fixture"><${prefix}:${tag} attributeName="href" values="javascript:void(0)" /></a></svg>`;
      const result = sanitize(html, {
        allowedTags: ["svg", "a", `${prefix}:${tag}`.toLowerCase()],
        allowedAttributes: false,
        allowedSchemes: ["https"],
      });
      assert.doesNotMatch(result, /javascript:/i, `${prefix}:${tag}`);
    }
  }
  const [major, minor] = packageVersion(docs, "sanitize-html")
    .split(".")
    .map(Number);
  assert.equal(major, 2);
  assert.ok(minor >= 18);
});

test("sanitize-html does not emit noscript discard content or unsafe refresh URLs", () => {
  const result = sanitize(
    '<div><noscript></div><img src="https://example.invalid/fixture.png"></noscript>',
    {
      allowedTags: ["div", "img"],
      allowedAttributes: { img: ["src"] },
      nonTextTags: ["script", "style", "textarea", "option", "noscript"],
    },
  );
  assert.doesNotMatch(result, /<img\b/i);
  for (const url of ["javascript:void(0)", "data:text/html,fixture"]) {
    assert.doesNotMatch(
      sanitize(`<meta http-equiv="refresh" content="0;url=${url}">`, {
        allowedTags: ["meta"],
        allowedAttributes: { meta: ["http-equiv", "content"] },
      }),
      /javascript:|data:text\/html/i,
    );
  }
  assert.equal(
    sanitize('<p><a href="https://example.invalid">fixture</a></p>', {
      allowedTags: ["p", "a"],
      allowedAttributes: { a: ["href"] },
    }),
    '<p><a href="https://example.invalid">fixture</a></p>',
  );
});

test("Vite's published distribution only includes patched copies of reviewed packages", async () => {
  const metadata = radar("vite/package.json");
  const { version } = await import(pathToFileURL(radar.resolve("vite")).href);
  assert.equal(metadata.name, "vite");
  assert.equal(version, "8.4.6");
  assert.equal(metadata.version, version);

  const { satisfies } = docs("next/dist/compiled/semver");
  const floors = new Map([
    ["cross-spawn", ">=7.1.1"],
    ["glob", ">=15.0.14"],
    ["js-yaml", ">=4.3.3"],
    ["launch-editor", ">=2.14.2"],
    ["minimatch", ">=11.0.25"],
    ["terser", ">=5.51.3"],
    ["ws", ">=8.23.4"],
  ]);
  const dist = join(dirname(radar.resolve("vite/package.json")), "dist");
  const inventoried = new Set<string>();
  for (const entry of readdirSync(dist, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile() || !/\.[cm]?js$/.test(entry.name)) continue;
    const source = readFileSync(join(entry.parentPath, entry.name), "utf8");
    const markers = source.matchAll(
      /node_modules\/\.pnpm\/(cross-spawn|glob|js-yaml|launch-editor|minimatch|terser|ws)@([^/()\s]+)\//g,
    );
    for (const [, name, bundledVersion] of markers) {
      inventoried.add(name);
      assert.ok(
        satisfies(bundledVersion, floors.get(name)),
        `${name}@${bundledVersion} in ${entry.name}`,
      );
    }
  }
  assert.ok(
    inventoried.has("launch-editor"),
    "bundled editor was not inventoried",
  );
  assert.ok(inventoried.has("ws"), "bundled WebSocket was not inventoried");
});

test("Prisma's Hono static adapter does not decode past prefix authentication", async () => {
  const { Hono } = prismaDev("hono");
  const { serveStatic } = prismaDev("hono/serve-static");
  let reads = 0;
  const app = new Hono();
  app.use(
    "/files/private/*",
    (context: { text: (body: string, status: number) => Response }) =>
      context.text("denied", 401),
  );
  app.use(
    "/files/*",
    serveStatic({
      getContent: async (path: string) => {
        reads += 1;
        return `fixture:${path}`;
      },
    }),
  );
  const protectedResponse = await app.request("/files/private/fixture.txt");
  assert.equal(protectedResponse.status, 401);
  const encodedResponse = await app.request("/files/%%37%30rivate/fixture.txt");
  assert.equal(encodedResponse.status, 404);
  assert.equal(reads, 0);
  const publicResponse = await app.request("/files/public/fixture.txt");
  assert.equal(publicResponse.status, 200);
  assert.match(await publicResponse.text(), /fixture/);
});

test("markdown-it processes bounded pathological inputs in an isolated child", () => {
  const version = packageVersion(backend, "markdown-it");
  assert.ok(version.startsWith("14.3."));
  assert.ok(Number(version.split(".")[2]) >= 3);
  const result = spawnSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      String.raw`
    import { createRequire } from 'node:module';
    const MarkdownIt = createRequire(${JSON.stringify(join(root, "apps/docs-backend/package.json"))})('markdown-it');
    const plain = new MarkdownIt();
    const html = new MarkdownIt({ html: true });
    const typography = new MarkdownIt({ typographer: true });
    for (const opener of ['<!--', '<?x', '<!A', '<![CDATA[']) html.render('fixture ' + opener.repeat(8000));
    plain.render('[fixture]: /target "' + 'line\n'.repeat(12000));
    plain.render('[' + 'label\n'.repeat(4000));
    typography.render('"a '.repeat(4000) + "b' ".repeat(4000));
    if (!plain.render('# Fixture\n\n[link](/safe)').includes('<h1>Fixture</h1>')) process.exit(1);
    console.log('bounded fixtures completed');
  `,
    ],
    { timeout: 10000, encoding: "utf8", maxBuffer: 1024 * 1024 },
  );
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /bounded fixtures completed/);
});
