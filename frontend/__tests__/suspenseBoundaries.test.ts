/**
 * @jest-environment node
 *
 * `next build` fails to prerender a page that reads `useSearchParams()` with no
 * `<Suspense>` boundary above it. This keeps the boundary next to the hook call,
 * so a component stays safe wherever it is rendered.
 */
import { readdirSync, readFileSync } from "fs";
import path from "path";

const ROOT = path.resolve(__dirname, "..");
const SOURCE_DIRS = ["app", "components", "context", "features", "hooks"];

/** Hooks that read the search params on behalf of their caller. */
const WRAPPING_HOOKS: Record<string, string> = {
  useSearchFilters: "hooks/useSearchFilters.ts",
};

function sourceFiles(dir: string): string[] {
  return readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const relative = `${dir}/${entry.name}`;
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sourceFiles(relative);
    return /\.tsx?$/.test(entry.name) && !/\.(test|spec)\./.test(entry.name) ? [relative] : [];
  });
}

const stripComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

const readers = SOURCE_DIRS.flatMap(sourceFiles).filter((file) => {
  if (Object.values(WRAPPING_HOOKS).includes(file)) return false;
  const code = stripComments(readFileSync(path.join(ROOT, file), "utf8"));
  return ["useSearchParams", ...Object.keys(WRAPPING_HOOKS)].some((hook) =>
    new RegExp(`\\b${hook}\\(`).test(code),
  );
});

describe("Suspense boundaries around search params", () => {
  it("finds the components that read them", () => {
    expect(readers).toContain("components/dashboard/DashboardControls.tsx");
  });

  it.each(readers)("%s renders a Suspense boundary", (file) => {
    const code = stripComments(readFileSync(path.join(ROOT, file), "utf8"));
    expect(code).toMatch(/<(Suspense|SuspenseWrapper)\b/);
  });
});
