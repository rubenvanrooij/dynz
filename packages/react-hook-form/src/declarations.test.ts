// @vitest-environment node
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "tsdown";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const packageDir = fileURLToPath(new URL("..", import.meta.url));

describe("the published declarations", () => {
  let outDir: string;

  beforeAll(async () => {
    outDir = await mkdtemp(join(tmpdir(), "dynz-react-hook-form-dts-"));
    await build({ cwd: packageDir, config: join(packageDir, "tsdown.config.ts"), outDir, logLevel: "silent" });
  }, 60_000);

  afterAll(() => rm(outDir, { recursive: true, force: true }));

  // A copy of the dynz types is a different type from the app's own `dynz`: a dynz
  // `Predicate` or `ObjectSchema` would then not be accepted by this package.
  it.each(["index.d.mts", "index.d.cts"])(
    "%s imports the dynz types instead of carrying a copy",
    async (file: string) => {
      const declarations = await readFile(join(outDir, file), "utf8");

      expect(declarations).toMatch(/^import .* from "dynz";$/m);
      expect(declarations).not.toMatch(/^type (Predicate|ObjectSchema|SchemaValues)\b/m);
    }
  );
});
