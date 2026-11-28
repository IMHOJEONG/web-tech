import assert from "node:assert/strict";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { constants, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative, resolve, sep } from "node:path";

const [checkout, mode] = process.argv.slice(2);
if (!checkout || !["cwv", "hydration"].includes(mode)) {
  throw new Error(
    "Usage: node prepare-docs-performance.mjs ISOLATED_CHECKOUT cwv|hydration",
  );
}
const root = realpathSync(checkout);
const fromRepository = relative(resolve(import.meta.dirname, "../.."), root);
if (!fromRepository.startsWith(".." + sep)) {
  throw new Error("Use an isolated source copy outside the repository.");
}
const app = join(root, "apps/docs");
const require = createRequire(join(app, "package.json"));
const sharp = require("sharp");
const assets = join(app, "public/cwv-fixture");
const documents = join(app, "data/v8");
await mkdir(assets, { recursive: true });
await mkdir(documents, { recursive: true });

const width = 1440;
const height = 810;
const pixels = Buffer.alloc(width * height * 3);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 3;
    const grain = ((x * 37) ^ (y * 59) ^ (x * y)) & 31;
    pixels[i] = 25 + (x % 160) + grain;
    pixels[i + 1] = 24 + (y % 168) + grain;
    pixels[i + 2] = 40 + ((x + y) % 140) + grain;
  }
}
const first = "article-1440.jpg";
await sharp(pixels, { raw: { width, height, channels: 3 } })
  .jpeg({ quality: 92 })
  .toFile(join(assets, first));
await sharp(pixels, { raw: { width, height, channels: 3 } })
  .rotate(180)
  .jpeg({ quality: 89 })
  .toFile(join(assets, "article-later.jpg"));

const samples = {
  ko: {
    title: "화면이 나타나기까지 걸리는 시간",
    lead: "이 문단은 한글이 처음 표시되는 순간과 웹 글꼴이 적용된 뒤의 줄바꿈을 비교하는 합성 표본입니다. 처음 화면에 들어오는 글자와 그 아래 요소가 움직이는 시점을 생략 없이 확인합니다.",
    detail:
      "문서가 로드되면 제목과 문단, 본문 이미지가 차례로 나타납니다. 같은 글을 서로 다른 너비로 표시하여 어떤 줄에서 모양이 바뀌는지 기록합니다. 브라우저가 처리하는 과정을 한 화면 안에서 재현하기 위한 내용입니다.",
    heading: "본문 아래쪽",
  },
  en: {
    title: "How long it takes a page to appear",
    lead: "This synthetic paragraph helps track the first time its letters are painted and whether line breaks change after fonts arrive. The contents near the top of the page make it possible to compare the same article at narrow and wide widths.",
    detail:
      "The title, paragraphs, and article image appear as the document loads. Rendering the same text at different viewport widths makes the changes in line wrapping easier to track. This paragraph is a repeatable fixture for browser measurements.",
    heading: "Further down the article",
  },
};

for (const [locale, sample] of Object.entries(samples)) {
  for (const kind of ["image", "text"]) {
    const slug = `cwv-${locale}-${kind}`;
    const image =
      kind === "image"
        ? `\n\n![Synthetic gradient](/cwv-fixture/${first})`
        : "";
    const tail =
      kind === "image"
        ? "\n\n![Synthetic gradient lower in the article](/cwv-fixture/article-later.jpg)"
        : "";
    const mdx = `---
title: '${sample.title}'
slug: ${slug}
date: 2026-11-25
updatedAt: 2026-11-25
summary: '${sample.title}'
authorName: Synthetic Fixture
authorRole: Performance Fixture
readMinutes: 3
topicLabel: Performance
tags: [performance]
status: published
---

# ${sample.title}

${sample.lead}${image}

## ${sample.heading}

${Array(12).fill(sample.detail).join("\n\n")}${tail}
`;
    await writeFile(join(documents, `${slug}.mdx`), mdx, { flag: "wx" });
  }
}

if (mode === "cwv") {
  const base = await readFile(join(documents, "cwv-ko-image.mdx"), "utf8");
  await writeFile(
    join(documents, "cwv-ko-diagram.mdx"),
    base
      .replace("slug: cwv-ko-image", "slug: cwv-ko-diagram")
      .replace(
        `![Synthetic gradient](/cwv-fixture/${first})`,
        "![Synthetic diagram](/diagrams/http-response-stages.png)",
      ),
    { flag: "wx" },
  );
}

async function replace(name, edits) {
  const path = join(app, name);
  let source = await readFile(path, "utf8");
  for (const [from, to] of edits) {
    assert.equal(source.split(from).length, 2, `${name}: ${from}`);
    source = source.replace(from, to);
  }
  await writeFile(path, source);
}
// Webpack cannot consume this .mts export directly on this harness host.
await copyFile(
  join(root, "packages/api/csp-reporting.mts"),
  join(root, "packages/api/csp-reporting.ts"),
  constants.COPYFILE_EXCL,
);
await replace("app/api/csp-report/route.ts", [
  [
    "@web-tech/api/csp-reporting",
    "../../../../../packages/api/csp-reporting.ts",
  ],
]);

if (mode === "hydration") {
  const base = await readFile(join(documents, "cwv-ko-text.mdx"), "utf8");
  for (let i = 1; i <= 16; i++) {
    const slug = `react-hydration-fixture-${String(i).padStart(2, "0")}`;
    const article = base
      .replace("slug: cwv-ko-text", `slug: ${slug}`)
      .replaceAll(
        "화면이 나타나기까지 걸리는 시간",
        `React 렌더링 합성 표본 ${i}`,
      );
    await writeFile(join(documents, `${slug}.mdx`), article, { flag: "wx" });
  }

  await writeFile(
    join(app, "shared/ui/hydration-probe.tsx"),
    `'use client'

import { Profiler, type ProfilerOnRenderCallback, type ReactNode } from 'react'

const onRender: ProfilerOnRenderCallback = (id, phase, actualDuration, baseDuration, startTime, commitTime) => {
    const collector = window as typeof window & { __docsHydration?: object[] }
    ;(collector.__docsHydration ??= []).push({ id, phase, actualDuration, baseDuration, startTime, commitTime })
}

export function HydrationProbe({ id, children }: { id: string; children: ReactNode }) {
    return <Profiler id={id} onRender={onRender}>{children}</Profiler>
}
`,
    { flag: "wx" },
  );

  const importProbe =
    "import { HydrationProbe } from '~/shared/ui/hydration-probe'\n";
  const wrap = (id, source) => [
    source,
    `<HydrationProbe id="${id}">${source}</HydrationProbe>`,
  ];
  await replace("app/[locale]/layout.tsx", [
    [
      "import { Metadata } from 'next'",
      `${importProbe}import { Metadata } from 'next'`,
    ],
    [
      "<NextIntlClientProvider locale={locale} messages={messages}>",
      '<HydrationProbe id="root"><NextIntlClientProvider locale={locale} messages={messages}>',
    ],
    ["</NextIntlClientProvider>", "</NextIntlClientProvider></HydrationProbe>"],
    wrap("header", "<Header />"),
    wrap("page", '<div className="flex-1 pb-16.25 sm:pb-0">{children}</div>'),
    wrap("top-loader", "<AppTopLoader />"),
    wrap("footer", "<Footer />"),
    wrap("bottom-nav", "<MobileBottomNav />"),
    wrap("analytics", "<Analytics />"),
    wrap("speed-insights", "<PerformanceInsights />"),
  ]);
  await replace("widgets/app-shell/ui/header.tsx", [
    [
      "import { Suspense } from 'react'",
      `${importProbe}import { Suspense } from 'react'`,
    ],
    wrap("header-search", "<Search />"),
    wrap("header-mobile-nav", "<MobileNavDrawer />"),
    wrap("header-navigation", "<Navigation />"),
    wrap("header-locale", "<LocaleSwitcher />"),
    wrap("header-theme", "<ThemeToggle />"),
  ]);
}
