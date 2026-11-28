import assert from "node:assert/strict";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";

const [checkout] = process.argv.slice(2);
if (!checkout) {
  throw new Error("Usage: node defer-docs-mobile-drawer.mjs ISOLATED_CHECKOUT");
}
const root = realpathSync(checkout);
const fromRepository = relative(resolve(import.meta.dirname, "../.."), root);
if (!fromRepository.startsWith(".." + sep)) {
  throw new Error("Use an isolated source copy outside the repository.");
}
const file = resolve(
  root,
  "apps/docs/widgets/app-shell/ui/mobile-nav-drawer.tsx",
);
const source = readFileSync(file, "utf8");
const active = "    const activeKey = getActiveNavigationKey(pathname)\n";
const tStart = source.indexOf("    const navT = useTranslations('navigation')");
const tEnd = source.indexOf("\n\n    return (\n        <Sheet ", tStart);
const panelStart = source.indexOf(
  '                <SheetTitle className="sr-only">',
);
const panelEnd = source.indexOf("            </SheetContent>", panelStart);
assert.ok(
  tStart > 0 && tEnd > tStart && panelStart > tEnd && panelEnd > panelStart,
);
assert.equal(source.split(active).length, 2);

const translations = source.slice(tStart, tEnd);
const panel = source
  .slice(panelStart, panelEnd)
  .replaceAll("() => setOpen(false)", "onClose")
  .split("\n")
  .map((line) => (line.startsWith("    ") ? line.slice(4) : line))
  .join("\n");
const body = `\nfunction MobileNavDrawerBody({ pathname, onClose }: { pathname: string; onClose: () => void }) {
${active}    const headerT = useTranslations('header')
${translations}

    return (
        <>
${panel}        </>
    )
}
`;
const parts =
  source.slice(0, tStart) +
  source.slice(tEnd, panelStart) +
  "                <MobileNavDrawerBody pathname={pathname} onClose={() => setOpen(false)} />\n" +
  source.slice(panelEnd);
writeFileSync(file, parts.replace(active, "") + body);
